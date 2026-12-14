import { useContext, useState, useMemo } from "react";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import { useEffect } from "react";
import { AuthContext } from "../context/AuthContext";
import "leaflet/dist/leaflet.css";
import axios from "../api/axios";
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

export default function Recommendations() {
   const { auth } = useContext(AuthContext);
   const currentUserId = auth?.user?.id;

   // itineraries
   const [itineraries, setItineraries] = useState([]);
   const [selectedItineraryId, setSelectedItineraryId] = useState(null);
   const [itinerariesLoading, setItinerariesLoading] = useState(true);

   // recommendations
   const [recommendations, setRecommendations] = useState([]);
   const [activePlanningTab, setActivePlanningTab] = useState("itinerary");

   const [currentRecommendationsPage, setCurrentRecommendationsPage] = useState(1);

   // limit recommendations to 4 on the page
   // can click next / back for more
   const PAGE_SIZE = 4;
   const totalPages = Math.ceil(recommendations.length / PAGE_SIZE);
   const pageStart = (currentRecommendationsPage - 1) * PAGE_SIZE;
   const visibleRecommendations = recommendations.slice(pageStart, pageStart + PAGE_SIZE);

   const [recommendationsLoading, setRecommendationsLoading] = useState(true);
   const [currentPage, setCurrentPage] = useState(1);

   const [filters, setFilters] = useState({
      q: "",
      budget: "",
      borough: "",
      interests: "",
   });
   const [submitFilters, setSubmittedFilters] = useState({
      q: "",
      budget: "",
      borough: "",
      interests: "",
   });
   // itinerary planning
   const [activePlanningTab, setActivePlanningTab] = useState("itinerary");
   const [message, setMessage] = useState("");

   // loading recommendations
   useEffect(() => {
      let isMounted = true;

      async function loadRecommendations() {
         setRecommendationsLoading(true);
         try {
            const params = {
               q: submitFilters.q.trim(),
               budget: submitFilters.budget || undefined,
               borough: submitFilters.borough || undefined,
               interests: submitFilters.interests || undefined,
            };

            const [restaurantResponse, attractionResponse] = await Promise.all([
               axios.get("/recommendations", {
                  params: { ...params, category: "restaurant" },
                  withCredentials: true,
               }),
               axios.get("/recommendations", {
                  params: { ...params, category: "attraction" },
                  withCredentials: true,
               }),
            ]);
            if (!isMounted) return;

            setRecommendations([
               ...restaurantResponse.data.recommendations,
               ...attractionResponse.data.recommendations,
            ]);
            setCurrentPage(1);
         } catch (error) {
            if (!isMounted) return;

            setMessage(
               error?.response?.data?.error ?? "Recommendations couldn't be loaded",
            );
         } finally {
            if (isMounted) setRecommendationsLoading(false);
         }
      }
      loadRecommendations();
      return () => {
         isMounted = false;
      };
   }, [submitFilters]);

   // fetching itinerary endpoints
   const selectedItinerary = useMemo(
      () => itineraries.find((itinerary) => itinerary.id === selectedItineraryId) ?? null,
      [itineraries, selectedItineraryId],
   );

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
                        const alreadyAdded = stops.some((stop) => stop.id === item.id);

                        return (
                           <article className="br-card" key={item.id}>
                              <div className="br-card-heading">
                                 <span className="br-category">{item.category}</span>
                                 {alreadyAdded && (
                                    <span className="br-added-label">In itinerary</span>
                                 )}
                              </div>
                              <h3>{item.name}</h3>
                              <p className="br-address">
                                 <span aria-hidden="true">⌖</span> {item.address}
                              </p>
                              {item.startsAt && (
                                 <p className="br-event-time">
                                    {new Date(item.startsAt).toLocaleString()}
                                 </p>
                              )}
                              <button
                                 className={
                                    alreadyAdded
                                       ? "br-add-button br-add-button-added"
                                       : "br-add-button"
                                 }
                                 type="button"
                                 onClick={() => addStop(item)}
                                 disabled={alreadyAdded}>
                                 {alreadyAdded
                                    ? "Added to itinerary"
                                    : "Add to itinerary"}
                              </button>
                           </article>
                        );
                     })}
                  </div>

                  {/* pagination */}
                  {recommendations.length > PAGE_SIZE && (
                     <div className="br-pagination" aria-label="Recommendation pages">
                        <button
                           type="button"
                           onClick={() =>
                              setCurrentRecommendationsPage((page) =>
                                 Math.max(1, page - 1),
                              )
                           }
                           disabled={currentRecommendationsPage == 1}>
                           Previous
                        </button>
                        <span>
                           Page {currentRecommendationsPage} of {totalPages}
                        </span>
                        <button
                           type="button"
                           onClick={() =>
                              setCurrentRecommendationsPage((page) =>
                                 Math.min(totalPages, page + 1),
                              )
                           }
                           disabled={currentRecommendationsPage >= totalPages}>
                           Next
                        </button>
                     </div>
                  )}
               </section>

               {/* tabs for itinerary planning and map */}
               <aside className="br-planning" aria-label="Itinerary planner">
                  <div
                     className="br-planner-tabs"
                     role="tablist"
                     aria-label="Planner views">
                     <button
                        id="br-itinerary-tab"
                        className={
                           activePlanningTab === "itinerary"
                              ? "br-planner-tab br-planner-tab-active"
                              : "br-planner-tab"
                        }
                        type="button"
                        role="tab"
                        aria-selected={activePlanningTab === "itinerary"}
                        aria-controls="br-itinerary-panel"
                        onClick={() => setActivePlanningTab("itinerary")}>
                        Itinerary
                     </button>
                     <button
                        id="br-map-tab"
                        className={
                           activePlanningTab === "map"
                              ? "br-planner-tab br-planner-tab-active"
                              : "br-planner-tab"
                        }
                        type="button"
                        role="tab"
                        aria-selected={activePlanningTab === "map"}
                        aria-controls="br-map-panel"
                        onClick={() => setActivePlanningTab("map")}>
                        Map
                     </button>
                  </div>

                  {activePlanningTab === "itinerary" ? (
                     <section className="br-panel" aria-labelledby="br-itinerary-title">
                        <div className="br-panel-heading">
                           <div>
                              <h2 id="br-itinerary-title">My itinerary</h2>
                           </div>
                           <span className="br-stop-count">{stops.length}</span>
                        </div>

                        {stops.length ? (
                           <ol className="br-stop-list">
                              {stops.map((stop, index) => (
                                 <li className="br-stop" key={stop.id}>
                                    <span className="br-stop-number">{index + 1}</span>
                                    <div className="br-stop-copy">
                                       <strong>{stop.name}</strong>
                                       <small>{stop.address}</small>
                                    </div>
                                    <button
                                       className="br-remove-button"
                                       type="button"
                                       onClick={() => removeStop(stop.id)}
                                       aria-label={`Remove ${stop.name} from itinerary`}>
                                       ×
                                    </button>
                                 </li>
                              ))}
                           </ol>
                        ) : (
                           <p className="br-empty">
                              Your itinerary is empty. Add a recommendation to start
                              planning.
                           </p>
                        )}
                     </section>
                  ) : (
                     <section
                        className="br-panel br-map-panel"
                        aria-labelledby="br-map-title">
                        <div className="br-panel-heading">
                           <div>
                              <h2 id="br-map-title">Itinerary map</h2>
                           </div>
                        </div>
                        <div className="br-map">
                           <MapContainer
                              center={[40.7484, -73.9857]}
                              zoom={12}
                              scrollWheelZoom={false}
                              className="br-map-canvas">
                              <TileLayer
                                 attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                 url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
                              />
                              {stops.map((stop) => (
                                 <Marker
                                    key={stop.id}
                                    position={[stop.latitude, stop.longitude]}>
                                    <Popup>{stop.name}</Popup>
                                 </Marker>
                              ))}
                           </MapContainer>
                        </div>
                     </section>
                  )}
               </aside>
            </div>
         </main>
      </div>
   );
}
