import api from "./axios";

// Search for registered users
export async function searchUsers(query) {
  const { data } = await api.get("/users/search", {
    params: { q: query },
  });
  return data;
}

// Send a friend request
export async function sendFriendRequest(receiverId) {
  const { data } = await api.post("/friends/requests", {
    receiverId,
  });
  return data;
}

// Get incoming friend requests
export async function getIncomingRequests() {
  const { data } = await api.get("/friends/requests/incoming");
  return data;
}

// Get outgoing friend requests
export async function getOutgoingRequests() {
  const { data } = await api.get("/friends/requests/outgoing");
  return data;
}

// Accept a friend request
export async function acceptFriendRequest(requestId) {
  const { data } = await api.patch(
    `/friends/requests/${requestId}/accept`
  );
  return data;
}

// Decline a friend request
export async function declineFriendRequest(requestId) {
  const { data } = await api.patch(
    `/friends/requests/${requestId}/decline`
  );
  return data;
}

// Get accepted friends
export async function getFriends() {
  const { data } = await api.get("/friends");
  return data;
}

// Remove a friend
export async function removeFriend(friendshipId) {
  const { data } = await api.delete(
    `/friends/${friendshipId}`
  );
  return data;
}

// Cancel an outgoing request
export async function cancelFriendRequest(requestId) {
  const { data } = await api.delete(
    `/friends/requests/${requestId}`
  );
  return data;
}