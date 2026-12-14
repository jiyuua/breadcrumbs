import { useRef, useState, useEffect, useContext } from "react";
import { Link, useNavigate } from "react-router";
import { AuthContext } from "../context/AuthContext";
import axios from "../api/axios";
import ProfileAvatar from "./ProfileAvatar";
import PreferencesForm from "./PreferencesForm";
import nycSunset from "../assets/nyc-sunset-2.jpg";
import "./Login.css";

const LOGIN_URL = "/auth/login";

// check if user has previously selected preferences
const hasSelectedPreferences = (preferences) =>
   Boolean(
      preferences &&
      ((Array.isArray(preferences.interests) && preferences.interests.length > 0) ||
         (Array.isArray(preferences.boroughs) && preferences.boroughs.length > 0) ||
         (Array.isArray(preferences.transportation) &&
            preferences.transportation.length > 0) ||
         (Number.isSafeInteger(preferences.budget) && preferences.budget >= 0) ||
         preferences.availableHours != null ||
         preferences.maxTravelMinutes != null),
   );

const Login = () => {
   const navigate = useNavigate();
   const { auth, loading, setAuth } = useContext(AuthContext);
   const userId = auth?.user?.id;
   const userRef = useRef();
   const errRef = useRef();

   const [email, setEmail] = useState("");
   const [password, setPassword] = useState("");
   const [errorMsg, setErrorMsg] = useState("");
   const [showPassword, setShowPassword] = useState(false);
   const [rememberMe, setRememberMe] = useState(true);
   const [showPreferencesModal, setShowPreferencesModal] = useState(false);
   const [isLoggingIn, setIsLoggingIn] = useState(false);

   useEffect(() => {
      userRef.current.focus();
   }, []);

   useEffect(() => {
      if (loading || !userId) return undefined;

      let isMounted = true;

      axios
         .get("/preferences", { withCredentials: true })
         .then(({ data }) => {
            if (!isMounted) return;

            if (hasSelectedPreferences(data?.preferences)) {
               navigate("/profile", { replace: true });
            } else {
               setShowPreferencesModal(true);
            }
         })
         .catch((error) => {
            if (!isMounted) return;

            setErrorMsg(
               error?.response?.data?.error ??
                  "We couldn't check your preferences. Refresh and try again.",
            );
            errRef.current?.focus();
         })
         .finally(() => {
            if (isMounted) setIsLoggingIn(false);
         });

      return () => {
         isMounted = false;
      };
   }, [userId, loading, navigate]);

   const handleSubmit = async (e) => {
      e.preventDefault();
      setErrorMsg("");
      setIsLoggingIn(true);

      let user;
      try {
         const response = await axios.post(
            LOGIN_URL,
            { email, password },
            { withCredentials: true },
         );
         user = response.data.user;
      } catch (error) {
         if (!error?.response) {
            setErrorMsg("No Server Response");
         } else if (error.response?.status === 400) {
            setErrorMsg("Missing Email or Password");
         } else if (error.response?.status === 401) {
            setErrorMsg("Unauthorized");
         } else {
            setErrorMsg("Login Failed");
         }
         errRef.current.focus();
         setIsLoggingIn(false);
         return;
      }

      setAuth({ user });
      setEmail("");
      setPassword("");
   };

   const continueToProfile = () => {
      setShowPreferencesModal(false);
      navigate("/profile", { replace: true });
   };

   return (
      <>
         <header className="bc-signup-header">
            <Link to="/" className="bc-signup-logo">
               <span aria-hidden="true">✦</span>
               Breadcrumbs
            </Link>

            <nav className="bc-signup-nav" aria-label="Main navigation">
               <Link to="/">Home</Link>
               <a href="/#features">Features</a>
               <a href="/#about">About</a>
               <a href="/#blog">Blog</a>
            </nav>

            <div className="bc-signup-header-actions">
               {!loading &&
                  (auth?.user ? (
                     <ProfileAvatar user={auth.user} />
                  ) : (
                     <>
                        <Link to="/login" className="bc-signup-login-button">
                           Log In
                        </Link>
                        <Link to="/signup" className="bc-signup-active-button">
                           Sign Up
                        </Link>
                     </>
                  ))}
            </div>
         </header>

         <main className="breadcrumbs-login">
            <section className="login-hero">
               <img
                  className="hero-photo"
                  src={nycSunset}
                  alt="New York City skyline at sunset"
               />

               <div className="sticky-note note-explore">
                  Explore
                  <br />
                  together
               </div>

               <div className="sticky-note note-plan">
                  Plan
                  <br />
                  easier
               </div>

               <div className="sticky-note note-memories">
                  Make
                  <br />
                  memories
               </div>

               <div className="hero-caption">Your next NYC adventure starts here ✦</div>
            </section>

            <section className="login-card">
               <div className="nyc-emblem" aria-hidden="true">
                  ✦ NYC ✦
               </div>

               <div className="login-inner">
                  <p className="login-eyebrow">WELCOME BACK TO</p>

                  <h1 className="login-brand">
                     Breadcrumbs <span>✦</span>
                  </h1>

                  <p className="login-description">
                     Log in to continue planning, exploring,
                     <br className="desktop-only" />
                     and making memories in NYC.
                  </p>

                  <p
                     ref={errRef}
                     className={errorMsg ? "login-error" : "login-error hidden"}
                     role="alert"
                     tabIndex="-1">
                     {errorMsg}
                  </p>

                  <form className="login-form" onSubmit={handleSubmit}>
                     <label className="login-input">
                        <span aria-hidden="true">✉</span>
                        <input
                           type="email"
                           ref={userRef}
                           autoComplete="email"
                           placeholder="Email address"
                           aria-label="Email address"
                           value={email}
                           onChange={(e) => {
                              setEmail(e.target.value);
                              setErrorMsg("");
                           }}
                           required
                        />
                     </label>

                     <label className="login-input">
                        <span aria-hidden="true">♙</span>
                        <input
                           type={showPassword ? "text" : "password"}
                           autoComplete="current-password"
                           placeholder="Password"
                           aria-label="Password"
                           value={password}
                           onChange={(e) => {
                              setPassword(e.target.value);
                              setErrorMsg("");
                           }}
                           required
                        />
                        <button
                           type="button"
                           className="password-toggle"
                           onClick={() => setShowPassword((current) => !current)}
                           aria-label={showPassword ? "Hide password" : "Show password"}>
                           {showPassword ? "Hide" : "Show"}
                        </button>
                     </label>

                     <div className="login-options">
                        <label className="remember-me">
                           <input
                              type="checkbox"
                              checked={rememberMe}
                              onChange={(e) => setRememberMe(e.target.checked)}
                           />
                           Remember me
                        </label>

                        <a href="#forgot-password">Forgot password?</a>
                     </div>

                     <button
                        className="login-submit"
                        type="submit"
                        disabled={isLoggingIn}>
                        {isLoggingIn ? "Checking..." : "Log In"}{" "}
                        <span aria-hidden="true">→</span>
                     </button>
                  </form>

                  <div className="login-divider">
                     <span />
                     OR
                     <span />
                  </div>

                  <div className="social-login">
                     <button
                        type="button"
                        onClick={() =>
                           alert("Google sign-in has not been connected yet.")
                        }>
                        <span className="google-icon">G</span>
                        Continue with Google
                     </button>

                     <button
                        type="button"
                        onClick={() =>
                           alert("Apple sign-in has not been connected yet.")
                        }>
                        <span className="apple-icon">●</span>
                        Continue with Apple
                     </button>
                  </div>

                  <p className="signup-text">
                     Don’t have an account?
                     <Link to="/signup">Sign Up →</Link>
                  </p>
               </div>
            </section>
         </main>
         {showPreferencesModal && (
            <div className="preferences-modal-backdrop">
               <section
                  className="preferences-modal"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="preferences-modal-title">
                  <h2 id="preferences-modal-title">Personalize your adventures</h2>
                  <p>Choose at least one preference to get started.</p>
                  <PreferencesForm requireSelection onSaved={continueToProfile} />
                  <button
                     className="preferences-modal-skip"
                     type="button"
                     onClick={continueToProfile}>
                     Skip for now
                  </button>
               </section>
            </div>
         )}
      </>
   );
};

export default Login;
