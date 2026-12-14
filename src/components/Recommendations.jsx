import { useContext, useState, useMemo, useCallback } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { useEffect } from "react";
import { AuthContext } from "../context/AuthContext";
import "leaflet/dist/leaflet.css";
import axios from "../api/axios";
import { SAVED_SPOT_CATEGORIES } from "../data/savedSpotCategories";
import "./Recommendations.css";

function hasValidCoordinates(item) {
   return (
      Number.isFinite(item.latitude) &&
      item.latitude >= -90 &&
      item.latitude <= 90 &&
      Number.isFinite(item.longitude) &&
      item.longitude >= -180 &&
      item.longitude <= 180
   );
}

function normalizeStop(stop) {
   return {
      id: stop.id,
      placeId: stop.placeId,
      name: stop.placeName ?? stop.name,
      address: stop.address ?? "",
      latitude: stop.latitude,
      longitude: stop.longitude,
      category: stop.category,
      position: stop.position,
   };
}

const BOROUGHS = ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"];
const CATEGORY_API_MAP = {
   "Food & Drink": ["restaurant"],
   "Arts & Culture": ["attraction"],
   "Nature & Outdoors": ["attraction"],
   "History & Landmarks": ["attraction"],
   Entertainment: ["attraction"],
   "Shopping & Fashion": ["attraction"],
   Wellness: ["attraction"],
   "Sports & Recreation": ["attraction"],
   Community: ["attraction"],
   Other: ["attraction"],
};
const PAGE_SIZE = 4;

function formatDateInput(date) {
   if (!date) return "";
   return new Date(date).toISOString().slice(0, 10);
}

function MapView({ stops }) {
   const map = useMap();

   useEffect(() => {
      const validStops = stops.filter(hasValidCoordinates);

      if (validStops.length === 0) {
         map.setView([40.7484, -73.9857], 12);
         return;
      }

      if (validStops.length === 1) {
         map.setView([validStops[0].latitude, validStops[0].longitude], 14);
         return;
      }

      map.fitBounds(
         validStops.map((stop) => [stop.latitude, stop.longitude]),
         {
            padding: [35, 35],
            maxZoom: 14,
         },
      );
   }, [map, stops]);
   return null;
}

export default function Recommendations() {
   const { auth } = useContext(AuthContext);
   const currentUserId = auth?.user?.id;

   const [savedSpots, setSavedSpots] = useState([]);

   // itineraries
   const [itineraries, setItineraries] = useState([]);
   const [selectedItineraryId, setSelectedItineraryId] = useState(null);
   const [itinerariesLoading, setItinerariesLoading] = useState(true);
   const [showCreatePlan, setShowCreatePlan] = useState(false);

   // recommendations
   const [recommendations, setRecommendations] = useState([]);
   const [recommendationsLoading, setRecommendationsLoading] = useState(true);
   const [currentPage, setCurrentPage] = useState(1);

   const totalPages = Math.ceil(recommendations.length / PAGE_SIZE);
   const pageStart = (currentPage - 1) * PAGE_SIZE;
   const visibleRecommendations = recommendations.slice(pageStart, pageStart + PAGE_SIZE);

   const [filters, setFilters] = useState({
      q: "",
      borough: "",
      category: "",
   });
   const [submitFilters, setSubmittedFilters] = useState({
      q: "",
      borough: "",
      category: "",
   });

   // itinerary planning
   const [activePlanningTab, setActivePlanningTab] = useState("itinerary");
   const [message, setMessage] = useState("");

   const [editingPlan, setEditingPlan] = useState(false);
   const [newPlan, setNewPlan] = useState({
      title: "",
      date: new Date().toISOString().slice(0, 10),
   });
   const [planEdit, setPlanEdit] = useState({
      title: "",
      date: "",
   });

   // friends
   const [friends, setFriends] = useState([]);
   const [inviteFriendId, setInviteFriendId] = useState("");

   // fetching itinerary endpoints
   const selectedItinerary = useMemo(
      () => itineraries.find((itinerary) => itinerary.id === selectedItineraryId) ?? null,
      [itineraries, selectedItineraryId],
   );

   const fetchItineraries = useCallback(async () => {
      setItinerariesLoading(true);

      try {
         const { data } = await axios.get("/itineraries", {
            withCredentials: true,
         });

         const loaded = data.itineraries ?? [];

         setItineraries(loaded);
         setSelectedItineraryId((current) =>
            current && loaded.some((item) => item.id === current) ? current : null,
         );
      } catch (error) {
         setMessage(error?.response?.data?.error ?? "Itineraries couldn't be loaded");
      } finally {
         setItinerariesLoading(false);
      }
   }, []);

   useEffect(() => {
      if (!currentUserId) {
         setSavedSpots([]);
         return;
      }

      axios
         .get("/saved-spots", { withCredentials: true })
         .then(({ data }) => setSavedSpots(data))
         .catch((error) => console.error("Could not load saved spots:", error));
   }, [currentUserId]);

   useEffect(() => {
      const timeoutId = setTimeout(fetchItineraries, 0);
      return () => clearTimeout(timeoutId);
   }, [fetchItineraries]);

   useEffect(() => {
      let isMounted = true;

      async function loadRecommendations() {
         setRecommendationsLoading(true);
         try {
            const params = {
               q: submitFilters.q.trim(),
               borough: submitFilters.borough || undefined,
               interest: submitFilters.category || undefined,
            };
            const categories = CATEGORY_API_MAP[submitFilters.category] ?? [
               "restaurant",
               "attraction",
            ];
            const responses = await Promise.all(
               categories.map((category) =>
                  axios.get("/recommendations", {
                     params: { ...params, category },
                     withCredentials: true,
                  }),
               ),
            );

            if (!isMounted) return;

            const loadedRecommendations = responses.flatMap(
               ({ data }) => data.recommendations ?? [],
            );

            setRecommendations(
               submitFilters.category
                  ? loadedRecommendations.filter(
                       (item) => item.category === submitFilters.category,
                    )
                  : loadedRecommendations,
            );
            setCurrentPage(1);
         } catch (error) {
            if (!isMounted) return;
            setMessage(error?.response?.data?.error ?? "Itineraries couldn't be loaded");
         } finally {
            if (isMounted) setRecommendationsLoading(false);
         }
      }
      loadRecommendations();
      return () => {
         isMounted = false;
      };
   }, [submitFilters]);

   useEffect(() => {
      axios
         .get("/friends", { withCredentials: true })
         .then(({ data }) => setFriends(data.friends ?? []))
         .catch((error) =>
            setMessage(error?.response?.data?.error ?? "Friends couldn't be loaded"),
         );
   }, []);

   const selectedStops = useMemo(
      () => (selectedItinerary?.stops ?? []).map(normalizeStop),
      [selectedItinerary],
   );

   const canEditSelected = Boolean(
      selectedItinerary &&
      (selectedItinerary.owner.id === currentUserId ||
         selectedItinerary.members.some(
            (member) =>
               member.user.id === currentUserId &&
               member.status === "ACCEPTED" &&
               member.role === "EDITOR",
         )),
   );

   async function createItinerary(event) {
      event.preventDefault();
      try {
         const { data } = await axios.post(
            "/itineraries",
            {
               title: newPlan.title,
               date: newPlan.date,
            },
            { withCredentials: true },
         );

         const created = {
            ...data.itinerary,
            owner: {
               id: currentUserId,
               name: auth?.user?.name ?? "",
            },
            members: [],
            stops: [],
         };

         setItineraries((current) => [...current, created]);
         setSelectedItineraryId(created.id);
         setNewPlan({
            title: "",
            date: new Date().toISOString().slice(0, 10),
         });
         setShowCreatePlan(false);

         setMessage("Itinerary created");
      } catch (error) {
         setMessage(error?.response?.data?.error ?? "Itinerary couldn't be created");
      }
   }

   function selectItinerary(itineraryId) {
      setSelectedItineraryId(itineraryId);
      setActivePlanningTab("itinerary");
   }

   function backToItineraries() {
      setSelectedItineraryId(null);
      setEditingPlan(false);
   }

   function beginEditingPlan() {
      if (!selectedItinerary) return;

      setPlanEdit({
         title: selectedItinerary.title,
         date: formatDateInput(selectedItinerary.date),
      });
      setEditingPlan(true);
   }

   // saving the edits to the selected itinerary
   async function saveItineraryEdit(event) {
      event.preventDefault();

      try {
         const { data } = await axios.patch(
            `/itineraries/${selectedItinerary.id}`,
            planEdit,
            { withCredentials: true },
         );

         setItineraries((current) =>
            current.map((itinerary) =>
               itinerary.id === selectedItinerary.id
                  ? { ...itinerary, ...data.itinerary }
                  : itinerary,
            ),
         );

         setEditingPlan(false);
         setMessage("Itinerary updated");
      } catch (error) {
         setMessage(error?.response?.data?.error ?? "Itinerary couldn't be updated");
      }
   }

   async function addStop(item) {
      if (!selectedItinerary) {
         setMessage("Create / select itinerary first");
         return;
      }
      if (!hasValidCoordinates(item)) {
         setMessage(`${item.name} can't be added because its location is missing.`);
         return;
      }

      try {
         const { data } = await axios.post(
            `/itineraries/${selectedItinerary.id}/stops`,
            {
               placeId: item.id,
               placeName: item.name,
               address: item.address,
               latitude: item.latitude,
               longitude: item.longitude,
               category: item.category,
            },
            { withCredentials: true },
         );

         setItineraries((current) =>
            current.map((itinerary) =>
               itinerary.id === selectedItinerary.id
                  ? {
                       ...itinerary,
                       stops: [...itinerary.stops, data.stop],
                    }
                  : itinerary,
            ),
         );
         setMessage(`${item.name} added`);
      } catch (error) {
         setMessage(error?.response?.data?.error ?? "Place couldn't be added");
      }
   }

   // remove itinerary stop
   async function removeStop(stopId) {
      try {
         await axios.delete(`/itineraries/${selectedItinerary.id}/stops/${stopId}`, {
            withCredentials: true,
         });

         // create new itinerary object with stop removed
         setItineraries((current) =>
            current.map((itinerary) =>
               itinerary.id === selectedItinerary.id
                  ? {
                       ...itinerary,
                       stops: itinerary.stops.filter((stop) => stop.id !== stopId),
                    }
                  : itinerary,
            ),
         );

         setMessage("Stop removed");
      } catch (error) {
         setMessage(error?.response?.data?.error ?? "Stop couldn't be removed");
      }
   }

   // friends permission for itineraries
   const canManageMembers = selectedItinerary?.owner.id === currentUserId;

   const availableFriends = friends.filter(
      (friend) =>
         !selectedItinerary?.members.some((member) => member.user.id === friend.id),
   );

   async function inviteFriend(event) {
      event.preventDefault();

      try {
         await axios.post(
            `/itineraries/${selectedItinerary.id}/invitations`,
            { userId: Number(inviteFriendId) },
            { withCredentials: true },
         );

         setInviteFriendId("");
         setMessage("Invitation sent");

         await fetchItineraries();
      } catch (error) {
         setMessage(error?.response?.data?.error ?? "Invitations couldn't be sent");
      }
   }

   async function changeRole(userId, role) {
      try {
         const { data } = await axios.patch(
            `/itineraries/${selectedItinerary.id}/members/${userId}`,
            { role },
            { withCredentials: true },
         );

         setItineraries((current) =>
            current.map((itinerary) =>
               itinerary.id === selectedItinerary.id
                  ? {
                       ...itinerary,
                       members: itinerary.members.map((member) =>
                          member.user.id === userId
                             ? { ...member, role: data.member.role }
                             : member,
                       ),
                    }
                  : itinerary,
            ),
         );
         setMessage("Friend role updated");
      } catch (error) {
         setMessage(error?.response?.data?.error ?? "Invitations couldn't be sent");
      }
   }

   function handleFilterSubmit(event) {
      event.preventDefault();
      setSubmittedFilters(filters);
   }

   async function toggleSavedSpot(item) {
      const placeId = String(item.id);

      const alreadySaved = savedSpots.some((spot) => spot.placeId === placeId);

      try {
         if (alreadySaved) {
            await axios.delete(`/saved-spots/${encodeURIComponent(placeId)}`, {
               withCredentials: true,
            });

            setSavedSpots((current) =>
               current.filter((spot) => spot.placeId !== placeId),
            );
            window.dispatchEvent(new Event("savedSpotsUpdated"));
         } else {
            const { data } = await axios.post(
               "/saved-spots",
               {
                  placeId,
                  name: item.name,
                  area: item.borough ?? item.area ?? item.address ?? "",
                  category: item.category ?? "",
                  image: item.image ?? null,
               },
               { withCredentials: true },
            );

            setSavedSpots((current) => [...current, data]);
            window.dispatchEvent(new Event("savedSpotsUpdated"));
         }
      } catch (error) {
         console.error("Could not update saved spots:", error);
         setMessage(error?.response?.data?.message ?? "Could not update saved spots");
      }
   }

   return (
      <div className="br-page br-embedded">
         <main className="br-main">
            <section className="br-intro" aria-labelledby="br-title">
               <div>
                  <h1 id="br-title">Find your next favorite place</h1>
                  <p className="br-intro-copy">
                     Gather places and events for your next New York adventure.
                  </p>
               </div>
            </section>

            {message && (
               <p className="br-message" role="status">
                  {message}
               </p>
            )}

            <form className="br-filter-form" onSubmit={handleFilterSubmit}>
               <input
                  type="search"
                  value={filters.q}
                  onChange={(event) =>
                     setFilters((current) => ({
                        ...current,
                        q: event.target.value,
                     }))
                  }
                  placeholder="Search recommendations"
                  aria-label="Search recommendations"
               />
               <select
                  value={filters.borough}
                  onChange={(event) =>
                     setFilters((current) => ({
                        ...current,
                        borough: event.target.value,
                     }))
                  }
                  aria-label="Filter by borough">
                  <option value="">All boroughs</option>
                  {BOROUGHS.map((borough) => (
                     <option key={borough} value={borough}>
                        {borough}
                     </option>
                  ))}
               </select>

               <select
                  value={filters.category}
                  onChange={(event) =>
                     setFilters((current) => ({
                        ...current,
                        category: event.target.value,
                     }))
                  }
                  aria-label="Filter by category">
                  <option value="">All categories</option>
                  {SAVED_SPOT_CATEGORIES.map((category) => (
                     <option key={category} value={category}>
                        {category}
                     </option>
                  ))}
               </select>
               <button type="submit">Search</button>
            </form>

            <div className="br-layout">
               <section className="br-results" aria-label="Places and events">
                  <div className="br-section-heading">
                     <div>
                        <p className="br-eyebrow">CURATED FOR YOU</p>
                        <h2>Recommendations</h2>
                     </div>
                     <span className="br-count">{recommendations.length} ideas</span>
                  </div>

                  {recommendationsLoading && (
                     <p className="br-message" role="status">
                        Loading recommendations...
                     </p>
                  )}

                  {!recommendationsLoading &&
                     recommendations.length === 0 &&
                     !message && (
                        <p className="br-message" role="status">
                           No recommendations found
                        </p>
                     )}

                  <div className="br-cards">
                     {visibleRecommendations.map((item) => {
                        const alreadyAdded = selectedStops.some(
                           (stop) => stop.placeId === item.id,
                        );

                        return (
                           <article className="br-card" key={item.id}>
                              <div className="br-card-heading">
                                 <span className="br-category">
                                    {item.category?.split(" ")[0] ?? "Other"}
                                 </span>

                                 {alreadyAdded && (
                                    <span className="br-added-label">Added</span>
                                 )}

                                 <button
                                    type="button"
                                    className="br-save-button"
                                    aria-label={
                                       savedSpots.some(
                                          (spot) => spot.placeId === String(item.id),
                                       )
                                          ? `Remove ${item.name} from saved spots`
                                          : `Save ${item.name}`
                                    }
                                    onClick={() => toggleSavedSpot(item)}>
                                    {savedSpots.some(
                                       (spot) => spot.placeId === String(item.id),
                                    )
                                       ? "♥"
                                       : "♡"}
                                 </button>
                              </div>

                              <h3>{item.name}</h3>
                              <p className="br-address">
                                 <span aria-hidden="true">⌖</span> {item.address}
                              </p>

                              <button
                                 className="br-add-button"
                                 type="button"
                                 disabled={
                                    alreadyAdded || !selectedItinerary || !canEditSelected
                                 }
                                 onClick={() => addStop(item)}>
                                 {alreadyAdded
                                    ? "Added to itinerary"
                                    : "Add to itinerary"}
                              </button>
                           </article>
                        );
                     })}
                  </div>
                  {recommendations.length > PAGE_SIZE && (
                     <div className="br-pagination">
                        <button
                           type="button"
                           disabled={currentPage === 1}
                           onClick={() =>
                              setCurrentPage((page) => Math.max(1, page - 1))
                           }>
                           Previous
                        </button>

                        <span>
                           Page {currentPage} of {totalPages}
                        </span>

                        <button
                           type="button"
                           disabled={currentPage >= totalPages}
                           onClick={() =>
                              setCurrentPage((page) => Math.min(totalPages, page + 1))
                           }>
                           Next
                        </button>
                     </div>
                  )}
               </section>

               <aside className="br-planning" aria-label="Itinerary planner">
                  <section className="br-panel" aria-labelledby="br-itineraries-title">
                     <div className="br-panel-heading">
                        <div>
                           <h2 id="br-itineraries-title">My Itineraries</h2>
                        </div>
                        <span className="br-stop-count">{itineraries.length}</span>
                     </div>

                     {itinerariesLoading && (
                        <p className="br-message">Loading itineraries...</p>
                     )}

                     {!selectedItinerary ? (
                        <>
                           <div className="br-plan-list">
                              {itineraries.map((itinerary) => (
                                 <button
                                    key={itinerary.id}
                                    type="button"
                                    className="br-plan-button"
                                    onClick={() => selectItinerary(itinerary.id)}>
                                    <strong>{itinerary.title}</strong>
                                    <small>
                                       {new Date(itinerary.date).toLocaleDateString()}
                                    </small>
                                 </button>
                              ))}
                           </div>

                           <button
                              type="button"
                              className="br-new-plan-button"
                              aria-expanded={showCreatePlan}
                              onClick={() => setShowCreatePlan((current) => !current)}>
                              {showCreatePlan ? "Cancel" : "+ New itinerary"}
                           </button>

                           {showCreatePlan && (
                              <form className="br-plan-form" onSubmit={createItinerary}>
                                 <input
                                    value={newPlan.title}
                                    onChange={(event) =>
                                       setNewPlan((current) => ({
                                          ...current,
                                          title: event.target.value,
                                       }))
                                    }
                                    placeholder="New itinerary title"
                                    required
                                 />
                                 <input
                                    type="date"
                                    value={newPlan.date}
                                    onChange={(event) =>
                                       setNewPlan((current) => ({
                                          ...current,
                                          date: event.target.value,
                                       }))
                                    }
                                    required
                                 />
                                 <button type="submit">Create plan</button>
                              </form>
                           )}
                        </>
                     ) : (
                        <div className="br-selected-itinerary">
                           <button
                              type="button"
                              className="br-back-button"
                              onClick={backToItineraries}>
                              ← Back
                           </button>

                           <div className="br-selected-heading">
                              <div>
                                 <h3>{selectedItinerary.title}</h3>
                                 <small>
                                    {new Date(
                                       selectedItinerary.date,
                                    ).toLocaleDateString()}
                                 </small>
                              </div>

                              {canEditSelected && (
                                 <button
                                    type="button"
                                    className="br-edit-button"
                                    onClick={beginEditingPlan}>
                                    Edit
                                 </button>
                              )}
                           </div>

                           {editingPlan && (
                              <form className="br-plan-form" onSubmit={saveItineraryEdit}>
                                 <input
                                    value={planEdit.title}
                                    onChange={(event) =>
                                       setPlanEdit((current) => ({
                                          ...current,
                                          title: event.target.value,
                                       }))
                                    }
                                    required
                                 />
                                 <input
                                    type="date"
                                    value={planEdit.date}
                                    onChange={(event) =>
                                       setPlanEdit((current) => ({
                                          ...current,
                                          date: event.target.value,
                                       }))
                                    }
                                    required
                                 />
                                 <button type="submit">Save</button>
                              </form>
                           )}

                           <div className="br-planner-tabs" role="tablist">
                              <button
                                 type="button"
                                 role="tab"
                                 aria-selected={activePlanningTab === "itinerary"}
                                 className={
                                    activePlanningTab === "itinerary"
                                       ? "br-planner-tab br-planner-tab-active"
                                       : "br-planner-tab"
                                 }
                                 onClick={() => setActivePlanningTab("itinerary")}>
                                 Itinerary
                              </button>
                              <button
                                 type="button"
                                 role="tab"
                                 aria-selected={activePlanningTab === "map"}
                                 className={
                                    activePlanningTab === "map"
                                       ? "br-planner-tab br-planner-tab-active"
                                       : "br-planner-tab"
                                 }
                                 onClick={() => setActivePlanningTab("map")}>
                                 Map
                              </button>
                           </div>

                           {activePlanningTab === "itinerary" ? (
                              <>
                                 {selectedStops.length ? (
                                    <ol className="br-stop-list">
                                       {selectedStops.map((stop, index) => (
                                          <li className="br-stop" key={stop.id}>
                                             <span className="br-stop-number">
                                                {index + 1}
                                             </span>
                                             <div className="br-stop-copy">
                                                <strong>{stop.name}</strong>
                                                <small>{stop.address}</small>
                                             </div>

                                             {canEditSelected && (
                                                <button
                                                   type="button"
                                                   className="br-remove-button"
                                                   onClick={() => removeStop(stop.id)}>
                                                   ×
                                                </button>
                                             )}
                                          </li>
                                       ))}
                                    </ol>
                                 ) : (
                                    <p className="br-empty">
                                       This itinerary has no stops yet.
                                    </p>
                                 )}

                                 {canManageMembers && (
                                    <div className="br-members">
                                       <h3>Friends</h3>

                                       {selectedItinerary.members.map((member) => (
                                          <div className="br-member" key={member.user.id}>
                                             <span>{member.user.name}</span>
                                             <select
                                                className="br-role-select"
                                                value={member.role}
                                                onChange={(event) =>
                                                   changeRole(
                                                      member.user.id,
                                                      event.target.value,
                                                   )
                                                }>
                                                <option value="EDITOR">Editor</option>
                                                <option value="VIEWER">Viewer</option>
                                             </select>
                                          </div>
                                       ))}

                                       <form
                                          className="br-invite-form"
                                          onSubmit={inviteFriend}>
                                          <select
                                             value={inviteFriendId}
                                             onChange={(event) =>
                                                setInviteFriendId(event.target.value)
                                             }
                                             required>
                                             <option value="">Select a friend</option>
                                             {availableFriends.map((friend) => (
                                                <option key={friend.id} value={friend.id}>
                                                   {friend.name}
                                                </option>
                                             ))}
                                          </select>
                                          <button type="submit">Invite</button>
                                       </form>
                                    </div>
                                 )}
                              </>
                           ) : (
                              <div className="br-map">
                                 <MapContainer
                                    key={selectedItineraryId ?? "empty"}
                                    center={[40.7484, -73.9857]}
                                    zoom={12}
                                    scrollWheelZoom={false}
                                    className="br-map-canvas">
                                    <TileLayer
                                       attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                       url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                                    />
                                    <MapView stops={selectedStops} />
                                    {selectedStops
                                       .filter(hasValidCoordinates)
                                       .map((stop) => (
                                          <Marker
                                             key={stop.id}
                                             position={[stop.latitude, stop.longitude]}>
                                             <Popup>{stop.name}</Popup>
                                          </Marker>
                                       ))}
                                 </MapContainer>
                              </div>
                           )}
                        </div>
                     )}
                  </section>
               </aside>
            </div>
         </main>
      </div>
   );
}
