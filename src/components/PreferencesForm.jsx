import { useEffect, useState } from "react";
import axios from "../api/axios";
import "./PreferencesForm.css";

const BOROUGHS = ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"];
const INTERESTS = [
   "Art & Culture",
   "Fashion",
   "Food & Beverage",
   "Beauty & Self-Care",
   "Sports & Wellness",
   "Music",
   "Volunteering & Community",
   "Movies & Games",
   "Outdoors",
   "History & Landmarks",
];
const TRANSPORTATIONMODE = ["Walking", "Subway", "Bus", "Biking", "Driving"];
const TRAVEL_TIME_OPTIONS = Array.from({ length: 13 }, (_, index) => index * 15);

const PreferencesForm = ({ requireSelection = false, onSaved }) => {
   // budget //
   const maxPrice = 150;
   const [minBudget, setMinBudget] = useState(0);
   const [maxBudget, setMaxBudget] = useState(maxPrice);

   const budget = maxBudget - minBudget;

   // interests //
   const [interests, setInterests] = useState([]);

   // boroughs //
   const [boroughs, setBoroughs] = useState([]);

   // transportations //
   const [transportation, setTransportation] = useState([]);

   // availability //
   const [availableHours, setAvailableHours] = useState(null);

   // travel time //
   const [maxTravelMinutes, setMaxTravelMinutes] = useState(null);

   const formatTravelTime = (minutes) => {
      if (minutes == null) return "Not set";

      const hours = Math.floor(minutes / 60);
      const remainingMinutes = minutes % 60;

      if (hours === 0) return `${remainingMinutes}min`;
      if (remainingMinutes === 0) return `${hours} hour`;

      return `${hours} hour ${remainingMinutes} min`;
   };

   const [errorMsg, setErrorMsg] = useState("");
   const [successMsg, setSuccessMsg] = useState("");
   const [isSubmitting, setIsSubmitting] = useState(false);

   useEffect(() => {
      let isMounted = true;

      axios
         .get("/preferences")
         .then(({ data }) => {
            if (!isMounted) return;

            const saved = data?.preferences;
            if (!saved) return;

            setMinBudget(0);
            setMaxBudget(
               Number.isSafeInteger(saved.budget) && saved.budget >= 0
                  ? Math.min(saved.budget, maxPrice)
                  : maxPrice,
            );
            setInterests(Array.isArray(saved.interests) ? saved.interests : []);
            setBoroughs(Array.isArray(saved.boroughs) ? saved.boroughs : []);
            setTransportation(
               Array.isArray(saved.transportation) ? saved.transportation : [],
            );
            setAvailableHours(saved.availableHours ?? null);
            setMaxTravelMinutes(saved.maxTravelMinutes ?? null);
         })
         .catch((error) => {
            if (!isMounted) return;
            if (error?.response?.status !== 401) {
               setErrorMsg("Could not load saved preferences.");
            }
         });

      return () => {
         isMounted = false;
      };
   }, []);

   const handleSubmit = async (e) => {
      e.preventDefault();
      setErrorMsg("");
      setSuccessMsg("");

      if (
         requireSelection &&
         interests.length === 0 &&
         boroughs.length === 0 &&
         transportation.length === 0 &&
         availableHours == null &&
         maxTravelMinutes == null
      ) {
         setErrorMsg("Choose at least one preference before continuing.");
         return;
      }

      setIsSubmitting(true);

      try {
         await axios.put("/preferences", {
            budget,
            interests,
            boroughs,
            transportation,
            availableHours,
            maxTravelMinutes,
         });
         setSuccessMsg("Preferences saved.");
         onSaved?.();
      } catch (error) {
         setErrorMsg(
            error?.response?.data?.error ??
               "Could not save preferences. Please try again.",
         );
      } finally {
         setIsSubmitting(false);
      }
   };
   return (
      <div>
         <form className="preferences" onSubmit={handleSubmit}>
            {/* budget */}
            <p>Budget</p>
            <div className="price-slider">
               <div className="slider-track" />
               <div
                  className="slider-selected"
                  style={{
                     left: `${(minBudget / maxPrice) * 100}%`,
                     width: `${((maxBudget - minBudget) / maxPrice) * 100}%`,
                  }}
               />
               {/* min budget */}
               <label>
                  Minimum Budget
                  <p>{minBudget}</p>
                  <input
                     type="range"
                     className="min-range"
                     min={0}
                     max={maxPrice}
                     onChange={(e) =>
                        setMinBudget(Math.min(Number(e.target.value), maxBudget - 10))
                     }
                     value={minBudget}
                     step={10}
                  />
               </label>

               {/* max budget */}
               <label>
                  Maximum Budget
                  <input
                     type="range"
                     className="max-range"
                     min={0}
                     max={maxPrice}
                     onChange={(e) =>
                        setMaxBudget(Math.max(Number(e.target.value), minBudget + 10))
                     }
                     value={maxBudget}
                     step={10}
                  />
                  <p>{maxBudget}</p>
               </label>
            </div>

            {/* interests */}
            <div className="interest-checkbox">
               <fieldset>
                  <legend>Interests</legend>
                  {INTERESTS.map((interest) => (
                     <label key={interest}>
                        <input
                           type="checkbox"
                           checked={interests.includes(interest)}
                           onChange={(e) =>
                              setInterests((current) =>
                                 e.target.checked
                                    ? [...current, interest]
                                    : current.filter((item) => item !== interest),
                              )
                           }
                        />
                        {interest}
                     </label>
                  ))}
               </fieldset>
            </div>
            {/* boroughs */}
            <div className="borough-checkbox">
               <fieldset>
                  <legend>Boroughs</legend>
                  {BOROUGHS.map((borough) => (
                     <label key={borough}>
                        <input
                           type="checkbox"
                           checked={boroughs.includes(borough)}
                           onChange={(e) =>
                              setBoroughs((current) =>
                                 e.target.checked
                                    ? [...current, borough]
                                    : current.filter((item) => item !== borough),
                              )
                           }
                        />
                        {borough}
                     </label>
                  ))}
               </fieldset>
            </div>

            {/* transportation */}
            <div className="transportation-checkbox">
               <fieldset>
                  <legend>Transportations</legend>
                  {TRANSPORTATIONMODE.map((transportationtype) => (
                     <label key={transportationtype}>
                        <input
                           type="checkbox"
                           checked={transportation.includes(transportationtype)}
                           onChange={(e) =>
                              setTransportation((current) =>
                                 e.target.checked
                                    ? [...current, transportationtype]
                                    : current.filter(
                                         (item) => item !== transportationtype,
                                      ),
                              )
                           }
                        />
                        {transportationtype}
                     </label>
                  ))}
               </fieldset>
            </div>

            {/* availability */}
            <div className="availability-form">
               <label>
                  Availability
                  <input
                     type="number"
                     min={0}
                     step={1}
                     value={availableHours ?? ""}
                     onChange={(e) =>
                        setAvailableHours(
                           e.target.value === "" ? null : Number(e.target.value),
                        )
                     }
                  />
               </label>
            </div>

            {/* travel time */}
            <div className="travel-time-form">
               <label>
                  Preferred Travel Time
                  {/* <input
                     type="number"
                     min={0}
                     step={15}
                     value={maxTravelMinutes ?? ""}
                     onChange={(e) =>
                        setMaxTravelMinutes(
                           e.target.value === "" ? null : Number(e.target.value),
                        )
                     }
                  /> */}
                  <select
                     value={maxTravelMinutes ?? ""}
                     onChange={(e) =>
                        setMaxTravelMinutes(
                           e.target.value === "" ? null : Number(e.target.value),
                        )
                     }>
                     <option value={""}>Select a time</option>
                     {TRAVEL_TIME_OPTIONS.map((minutes) => (
                        <option key={minutes} value={minutes}>
                           {formatTravelTime(minutes)}
                        </option>
                     ))}
                  </select>
               </label>
            </div>
            {errorMsg && (
               <p role="alert" className="preferences-error">
                  {errorMsg}
               </p>
            )}
            {successMsg && (
               <p role="status" className="preferences-success">
                  {successMsg}
               </p>
            )}
            <button type="submit" disabled={isSubmitting}>
               {isSubmitting ? "Saving..." : "Save your preferences"}
            </button>
         </form>
      </div>
   );
};
export default PreferencesForm;
