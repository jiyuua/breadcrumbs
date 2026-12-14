import { useEffect, useState } from "react";
import {
  searchUsers,
  sendFriendRequest,
  getIncomingRequests,
  getOutgoingRequests,
  acceptFriendRequest,
  declineFriendRequest,
  getFriends,
  removeFriend,
  cancelFriendRequest,
} from "../api/friends";
import "./Friends.css";

export default function Friends() {
  const [friends, setFriends] = useState([]);
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [showInvite, setShowInvite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function loadFriends() {
    const [friendsData, incomingData, outgoingData] =
      await Promise.all([
        getFriends(),
        getIncomingRequests(),
        getOutgoingRequests(),
      ]);

    setFriends(friendsData.friends || []);
    setIncoming(incomingData.requests || []);
    setOutgoing(outgoingData.requests || []);
  }

  useEffect(() => {
    loadFriends()
      .catch(() => setError("Unable to load friends."))
      .finally(() => setLoading(false));
  }, []);

  async function handleSearch(e) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (query.trim().length < 2) {
      setError("Enter at least 2 characters.");
      return;
    }

    setSearching(true);
    setResults([]);
    setSearched(false);

    try {
      const data = await searchUsers(query.trim());
      setResults(data.users || []);
      setSearched(true);
    } catch (err) {
      setError(
        err.response?.data?.message || "Search failed."
      );
    } finally {
      setSearching(false);
    }
  }

  async function handleAction(action, message) {
    setError("");
    setNotice("");
    setBusy(true);

    try {
      await action();
      await loadFriends();
      setNotice(message);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  function getUserStatus(userId) {
    if (friends.some((friend) => friend.id === userId)) {
      return "Already friends";
    }

    if (outgoing.some((req) => req.receiver.id === userId)) {
      return "Request sent";
    }

    if (incoming.some((req) => req.requester.id === userId)) {
      return "Incoming request";
    }

    return null;
  }

  function renderAvatar(name) {
    return (
      <span className="friends-avatar">
        {name?.charAt(0).toUpperCase() || "?"}
      </span>
    );
  }

  return (
    <section className="friends-section">
      <div className="friends-header">
        <div>
          <h2>My Friends</h2>
          <p>Good adventures are better together.</p>
        </div>

        <button
          className="friends-primary-btn"
          onClick={() => setShowInvite(!showInvite)}
        >
          {showInvite ? "Close" : "+ Invite a friend"}
        </button>
      </div>

      {error && (
        <p className="friends-error">{error}</p>
      )}

      {notice && (
        <p className="friends-notice">{notice}</p>
      )}

      {/* Search for friends */}
      {showInvite && (
        <div className="friends-search-panel">
          <h3>Find your friends</h3>

          <form
            className="friends-search-form"
            onSubmit={handleSearch}
          >
            <input
              type="text"
              placeholder="Search by name..."
              value={query}
              maxLength={100}
              onChange={(e) => {
                setQuery(e.target.value);
                setResults([]);
                setSearched(false);
              }}
            />

            <button
              className="friends-primary-btn"
              type="submit"
              disabled={searching || busy}
            >
              {searching ? "Searching..." : "Search"}
            </button>
          </form>

          {searched && results.length === 0 && (
            <p>No users found.</p>
          )}

          {results.map((user) => {
            const status = getUserStatus(user.id);

            return (
              <div className="friends-user-row" key={user.id}>
                {renderAvatar(user.name)}
                <span>{user.name}</span>

                {status ? (
                  <span className="friends-status">
                    {status}
                  </span>
                ) : (
                  <button
                    className="friends-primary-btn"
                    disabled={busy}
                    onClick={() =>
                      handleAction(
                        () => sendFriendRequest(user.id),
                        "Friend request sent!"
                      )
                    }
                  >
                    Add friend
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Incoming requests */}
      {incoming.length > 0 && (
        <div className="friends-request-section">
          <h3>Friend Requests ({incoming.length})</h3>

          {incoming.map((request) => (
            <div
              className="friends-user-row"
              key={request.id}
            >
              {renderAvatar(request.requester.name)}
              <span>{request.requester.name}</span>

              <div className="friends-actions">
                <button
                  className="friends-primary-btn"
                  disabled={busy}
                  onClick={() =>
                    handleAction(
                      () => acceptFriendRequest(request.id),
                      "Friend request accepted!"
                    )
                  }
                >
                  Accept
                </button>

                <button
                  className="friends-secondary-btn"
                  disabled={busy}
                  onClick={() =>
                    handleAction(
                      () => declineFriendRequest(request.id),
                      "Friend request declined."
                    )
                  }
                >
                  Decline
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Outgoing requests */}
      {outgoing.length > 0 && (
        <div className="friends-request-section">
          <h3>Pending Invitations ({outgoing.length})</h3>

          {outgoing.map((request) => (
            <div
              className="friends-user-row"
              key={request.id}
            >
              {renderAvatar(request.receiver.name)}
              <span>{request.receiver.name}</span>

              <button
                className="friends-secondary-btn"
                disabled={busy}
                onClick={() =>
                  handleAction(
                    () => cancelFriendRequest(request.id),
                    "Friend request canceled."
                  )
                }
              >
                Cancel
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Accepted friends */}
      <div className="friends-list">
        <h3>Your Friends ({friends.length})</h3>

        {loading ? (
          <p>Loading friends...</p>
        ) : friends.length === 0 ? (
          <div className="friends-empty">
            <h3>Your adventures start here!</h3>
            <p>Invite a friend to explore the city together.</p>

            <button
              className="friends-primary-btn"
              onClick={() => setShowInvite(true)}
            >
              Find friends
            </button>
          </div>
        ) : (
          <div className="friends-grid">
            {friends.map((friend) => (
              <article
                className="friends-card"
                key={friend.friendshipId}
              >
                {renderAvatar(friend.name)}

                <h3>{friend.name}</h3>

                <button
                  className="friends-secondary-btn"
                  disabled={busy}
                  onClick={() => {
                    if (
                      window.confirm(
                        `Remove ${friend.name} from your friends?`
                      )
                    ) {
                      handleAction(
                        () => removeFriend(friend.friendshipId),
                        "Friend removed."
                      );
                    }
                  }}
                >
                  Remove friend
                </button>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}