
import { useState, useEffect } from "react";
import "./Memories.css";

import {
  getMemories,
  getFriendsMemories,
  createMemory as saveMemory,
  uploadPhotos,
  getPhotoUrl,
  updateVisibility,
  deletePhoto,
  deleteMemory,
} from "../api/memories";

const emptyForm = {
  title: "",
  location: "",
  description: "",
  collection: "NYC Adventures",
  friends: "",
  visibility: "PRIVATE",
};

export default function Memories({ preview = false, onSeeAll }) {
  const [memories, setMemories] = useState([]);
  const [friendsMemories, setFriendsMemories] = useState([]);
  const [view, setView] = useState("mine");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [selected, setSelected] = useState(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [uploads, setUploads] = useState([]);
  const [saving, setSaving] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [pendingMemoryId, setPendingMemoryId] = useState(null);
  const [photoIndex, setPhotoIndex] = useState(0);

useEffect(() => {
  let cancelled = false;

  async function loadMemories() {
    try {
      setLoading(true);
      setError("");

      const [savedMemories, sharedMemories] = await Promise.all([
  getMemories(),
  preview ? Promise.resolve([]) : getFriendsMemories(),
]);

      const formattedMemories = await Promise.all(
  [...savedMemories, ...sharedMemories].map(async (memory) => {
          const photos = await Promise.all(
            (memory.photos || []).map(async (photo) => {
              try {
                return await getPhotoUrl(memory.id, photo.id);
              } catch {
                return null;
              }
            })
          );

          return {
            ...memory,
            date: new Date(memory.createdAt).toLocaleDateString(
              "en-US",
              {
                month: "long",
                year: "numeric",
              }
            ),
            photos: photos.filter(Boolean),
            photoIds: (memory.photos || [])
  .filter((_, index) => Boolean(photos[index]))
  .map((photo) => photo.id),
            friends: [],
            collection: "",
            favorite: false,
            comments: [],
          };
        })
      );

      if (!cancelled) {
  setMemories(
    formattedMemories.filter((memory) => !memory.user)
  );

  setFriendsMemories(
    formattedMemories.filter((memory) => memory.user)
  );
}
    } catch (err) {
      if (!cancelled) {
        setError(
          err.response?.data?.message ||
          "Unable to load memories."
        );
      }
    } finally {
      if (!cancelled) {
        setLoading(false);
      }
    }
  }

  loadMemories();

  return () => {
    cancelled = true;
  };
}, [preview]);


  const activeMemories =
  view === "mine" ? memories : friendsMemories;

const selectedMemory = activeMemories.find(
  (m) => m.id === selected
);

const isOwner = view === "mine";

  const visible = activeMemories.filter((memory) => {
    const matchesSearch = [
      memory.title,
      memory.location,
      memory.description,
    ]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase());

    const matchesFilter =
      filter === "All" ||
      (filter === "Favorites" && memory.favorite) ||
      (filter === "With Friends" && memory.friends.length > 0);

    return matchesSearch && matchesFilter;
  });


const handlePhotos = async (event) => {
  const files = Array.from(event.target.files || []);
  event.target.value = "";

  setUploadError("");

  const remaining = 6 - uploads.length;
  const accepted = files.slice(0, remaining);
  const allowedTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

if (accepted.some((file) => !allowedTypes.includes(file.type))) {
  setUploadError("Please select JPEG, PNG, or WebP images.");
  return;
}

  if (accepted.some((file) => file.size > 10 * 1024 * 1024)) {
    setUploadError("Each photo must be 10 MB or smaller.");
    return;
  }

  try {
    const photos = await Promise.all(
      accepted.map(
        (file) =>
          new Promise((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = () =>
              resolve({
                file,
                preview: reader.result,
              });

            reader.onerror = reject;
            reader.readAsDataURL(file);
          })
      )
    );

    setUploads((previous) =>
      [...previous, ...photos].slice(0, 6)
    );
  } catch {
    setUploadError("Unable to read the selected photos.");
  }
};

const createMemory = async (event) => {
  event.preventDefault();

  if (!form.title.trim() || uploads.length === 0 || saving) return;

  setSaving(true);
  setUploadError("");

  try {
    let memoryId = pendingMemoryId;

    if (!memoryId) {
      const memory = await saveMemory({
        title: form.title.trim(),
        location: form.location.trim() || "New York City",
        description: form.description.trim(),
        visibility: form.visibility,
      });

      memoryId = memory.id;
      setPendingMemoryId(memoryId);
    }

    await uploadPhotos(
      memoryId,
      uploads.map((photo) => photo.file)
    );

    setPendingMemoryId(null);
    setCreating(false);
    setForm(emptyForm);
    setUploads([]);
    setSearch("");
    setView("mine");
    setFilter("All");

    window.location.reload();
  } catch (err) {
    setUploadError(
      err.response?.data?.message ||
      "Unable to save your memory. Please try again."
    );
  } finally {
    setSaving(false);
  }
};


  
     
const handleDeleteMemory = async (memoryId) => {
  if (!isOwner) return;

  const confirmed = window.confirm(
    "Are you sure you want to delete this memory and all its photos?"
  );

  if (!confirmed) return;

  try {
    await deleteMemory(memoryId);

    setMemories((previous) =>
      previous.filter((memory) => memory.id !== memoryId)
    );

    setSelected(null);
    setPhotoIndex(0);
  } catch (err) {
    alert(
      err.response?.data?.message ||
      "Unable to delete memory."
    );
  }
};

const handleDeletePhoto = async () => {
  if (!isOwner || !selectedMemory) return;

  const memoryId = selectedMemory.id;
  const photoId = selectedMemory.photoIds?.[photoIndex];

  if (!photoId) return;

  const confirmed = window.confirm(
    "Are you sure you want to delete this photo?"
  );

  if (!confirmed) return;

  try {
    await deletePhoto(memoryId, photoId);

    setMemories((previous) =>
      previous.map((memory) =>
        memory.id === memoryId
          ? {
              ...memory,
              photos: memory.photos.filter(
                (_, index) => index !== photoIndex
              ),
              photoIds: memory.photoIds.filter(
                (id) => id !== photoId
              ),
            }
          : memory
      )
    );

    setPhotoIndex(0);
  } catch (err) {
    alert(
      err.response?.data?.message ||
      "Unable to delete photo."
    );
  }
};


  return (
    <section className="bp-panel bp-memories-panel">
      <div className="bp-section-heading">
        <div>
          <span className="bp-eyebrow">
            EVERY BREADCRUMB TELLS A STORY
          </span>
          <h2>▧ My Memories</h2>
          {!preview && (
            <p className="bp-memory-subtitle">
              A little collection of moments worth keeping.
            </p>
          )}
        </div>

        <button
          className="bp-memory-create"
          onClick={() => (preview ? onSeeAll?.() : setCreating(true))}
        >
          {preview ? "See all →" : "+ Add memory"}
        </button>
      </div>

      {!preview && (
        <div className="bp-memory-toolbar">
          <input
            type="search"
            placeholder="Search your memories..."
            aria-label="Search memories"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          
<div className="bp-memory-filters">
  <button
    className={view === "mine" ? "active" : ""}
    onClick={() => {
      setView("mine");
      setSelected(null);
      setSearch("");
      setFilter("All");
    }}
  >
    My Memories
  </button>

  <button
    className={view === "friends" ? "active" : ""}
    onClick={() => {
      setView("friends");
      setSelected(null);
      setSearch("");
      setFilter("All");
    }}
  >
    Friends' Memories
  </button>
</div>

        </div>
      )}

      {loading ? (
  <p className="bp-memory-empty">
    Loading your memories...
  </p>
) : error ? (
  <p className="bp-memory-empty" role="alert">
    {error}
  </p>
) : visible.length === 0 ? (
        <p className="bp-memory-empty">
          No memories found. Your next adventure is waiting! ✦
        </p>
      ) : (
        <div className="bp-memories">
          {visible.slice(0, preview ? 2 : undefined).map((memory) => (
            <article className="bp-memory" key={memory.id}>
              <div className="bp-memory-image-wrap">
                <button
                  className="bp-memory-open"
                  onClick={() => {
                    setSelected(memory.id);
                    setPhotoIndex(0);
                  }}
                  aria-label={`View ${memory.title}`}
                >
                 {memory.photos.length > 0 ? (
  <img src={memory.photos[0]} alt={memory.title} />
) : (
  <div className="bp-memory-no-photo">
    No photos yet
  </div>
)}
                </button>


              </div>

              <div className="bp-memory-card-content">
                <small>{memory.date}</small>
                <h3>{memory.title}</h3>
                {memory.user && (
  <small>Shared by {memory.user.name}</small>
)}
                <small className="bp-memory-visibility">
  {memory.visibility === "FRIENDS"
    ? "👥 Shared with friends"
    : "🔒 Private"}
</small>
                <p>⌖ {memory.location}</p>

                {!preview && (
                  <div className="bp-memory-card-footer">
                    <span>▧ {memory.photos.length} photos</span>
                  </div>
                )}

                <button
                  className="bp-memory-view-link"
                  onClick={() => {
                    setSelected(memory.id);
                    setPhotoIndex(0);
                  }}
                >
                  View memory →
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {selectedMemory && (
        <div
          className="bp-memory-backdrop"
          onClick={() => setSelected(null)}
        >
          <div
            className="bp-memory-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={selectedMemory.title}
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="bp-memory-close"
              onClick={() => setSelected(null)}
              aria-label="Close"
            >
              ×
            </button>

            <div className="bp-memory-gallery">
              {selectedMemory.photos.length > 0 ? (
  <img
    src={selectedMemory.photos[photoIndex]}
    alt={selectedMemory.title}
  />
) : (
  <div className="bp-memory-no-photo">
    No photos yet
  </div>
)}
              {selectedMemory.photos.length > 1 && (
                <div className="bp-memory-gallery-controls">
                  <button
                    onClick={() =>
                      setPhotoIndex((previous) =>
                        (previous - 1 + selectedMemory.photos.length) %
                        selectedMemory.photos.length
                      )
                    }
                    aria-label="Previous photo"
                  >
                    ←
                  </button>
                  <span>
                    {photoIndex + 1} / {selectedMemory.photos.length}
                  </span>
                  <button
                    onClick={() =>
                      setPhotoIndex((previous) =>
                        (previous + 1) % selectedMemory.photos.length
                      )
                    }
                    aria-label="Next photo"
                  >
                    →
                  </button>
                </div>
              )}
            </div>

            <div className="bp-memory-dialog-content">
              <small>{selectedMemory.date}</small>
              <h2>{selectedMemory.title}</h2>
{isOwner && (
<label>
  Memory visibility
  <select
    value={selectedMemory.visibility}
    onChange={async (event) => {
      const visibility = event.target.value;

      try {
        await updateVisibility(
          selectedMemory.id,
          visibility
        );

        setMemories((previous) =>
          previous.map((memory) =>
            memory.id === selectedMemory.id
              ? { ...memory, visibility }
              : memory
          )
        );
      } catch (err) {
        alert(
          err.response?.data?.message ||
          "Unable to update memory visibility."
        );
      }
    }}
  >
    <option value="PRIVATE">Private - Only me</option>
    <option value="FRIENDS">Share with friends</option>
  </select>
</label>
)}

              <p>⌖ {selectedMemory.location}</p>
              <p>{selectedMemory.description}</p>

{isOwner && (
  <div className="bp-memory-actions">
    {selectedMemory.photos.length > 0 && (
      <button
        type="button"
        onClick={handleDeletePhoto}
        className="bp-memory-delete"
      >
        Delete this photo
      </button>
    )}

    <button
      type="button"
      onClick={() =>
        handleDeleteMemory(selectedMemory.id)
      }
      className="bp-memory-delete"
    >
      Delete memory
    </button>
  </div>
)}

            </div>
          </div>
        </div>
      )}

      {creating && (
        <div
          className="bp-memory-backdrop"
          onClick={() => setCreating(false)}
        >
          <div
            className="bp-memory-dialog bp-memory-create-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Create memory"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="bp-memory-close"
              onClick={() => setCreating(false)}
              aria-label="Close"
            >
              ×
            </button>

            <h2>Create a Memory ✦</h2>
            <p>Save the little moments that made your day special.</p>

            <form onSubmit={createMemory}>
              <label>
                Memory title
                <input
                  required
                  maxLength={80}
                  value={form.title}
                  onChange={(event) =>
                    setForm({ ...form, title: event.target.value })
                  }
                  placeholder="A day worth remembering..."
                />
              </label>

              <label>
                Location
                <input
                  value={form.location}
                  onChange={(event) =>
                    setForm({ ...form, location: event.target.value })
                  }
                  placeholder="Where did you go?"
                />
              </label>

              <label>
                Your story
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(event) =>
                    setForm({ ...form, description: event.target.value })
                  }
                  placeholder="Tell us about this memory..."
                />
              </label>

              
<label>
  Who can see this memory?
  <select
    value={form.visibility}
    disabled={saving || pendingMemoryId !== null}
    onChange={(event) =>
      setForm({
        ...form,
        visibility: event.target.value,
      })
    }
  >
    <option value="PRIVATE">Private — Only me</option>
    <option value="FRIENDS">Share with friends</option>
  </select>
</label>

<label>
  Upload photos (up to 6)
  <input
    type="file"
    accept="image/jpeg,image/png,image/webp"
    multiple
    onChange={handlePhotos}
    disabled={saving || uploads.length >= 6}
  />
</label>

              <p>{uploads.length} / 6 photos selected</p>

              {uploads.length > 0 && (
                <div className="bp-memory-upload-preview">
                  {uploads.map((photo, index) => (
                    <div key={index}>
                    <img src={photo.preview} alt={`Upload ${index + 1}`} />
                      <button
                        type="button"
                        onClick={() =>
                          setUploads((previous) =>
                            previous.filter((_, i) => i !== index)
                          )
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}

              
{uploadError && (
  <p role="alert" style={{ color: "#b91c1c" }}>
    {uploadError}
  </p>
)}

<button
  className="bp-memory-submit"
  type="submit"
  disabled={
    saving ||
    !form.title.trim() ||
    uploads.length === 0
  }
>
  {saving ? "Saving your memory..." : "Save Memory ✦"}
</button>

            </form>
          </div>
        </div>
      )}
    </section>
  );
}
