
import api from "./axios";

// Get the logged-in user's memories
export async function getMemories() {
  const { data } = await api.get("/memories");
  return data.memories;
}

// Get memories shared by friends
export async function getFriendsMemories() {
  const { data } = await api.get("/memories/friends");
  return data.memories;
}

// Create a memory
export async function createMemory(memory) {
  const { data } = await api.post("/memories", memory);
  return data.memory;
}

// Upload photos
export async function uploadPhotos(memoryId, files) {
  const formData = new FormData();

  files.forEach((file) => {
    formData.append("photos", file);
  });

  const { data } = await api.post(
    `/memories/${memoryId}/photos`,
    formData
  );

  return data.photos;
}

// Retrieve a photo's temporary URL
export async function getPhotoUrl(memoryId, photoId) {
  const { data } = await api.get(
    `/memories/${memoryId}/photos/${photoId}/url`
  );

  return data.url;
}

// Update memory privacy
export async function updateVisibility(memoryId, visibility) {
  const { data } = await api.patch(
    `/memories/${memoryId}/visibility`,
    { visibility }
  );

  return data;
}

// Delete a photo
export async function deletePhoto(memoryId, photoId) {
  const { data } = await api.delete(
    `/memories/${memoryId}/photos/${photoId}`
  );

  return data;
}

// Delete a memory
export async function deleteMemory(memoryId) {
  const { data } = await api.delete(
    `/memories/${memoryId}`
  );

  return data;
}
