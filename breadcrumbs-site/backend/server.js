require("dotenv").config({
   path: require("path").resolve(__dirname, ".env"),
});

const express = require("express");
const bcrypt = require("bcryptjs");
const prisma = require("./prismaClient");

const session = require("express-session");
const PgSession = require("connect-pg-simple")(session);
const { Pool } = require("pg");

const upload = require("./memoryUpload");

const {
   processMemoryPhoto,
   uploadMemoryPhoto,
   deleteMemoryPhoto,
} = require("./memoryPhotoStorage");

const { supabase, storageBucket } = require("./supabaseStorage");
const { addTransitionType } = require("react");

// PostgreSQL connection pool for storing sessions
const sessionPool = new Pool({
   connectionString: process.env.DATABASE_URL,
});

const app = express();
app.use(express.json());
// Configure user sessions
app.use(
   session({
      store: new PgSession({
         pool: sessionPool,
         tableName: "user_sessions",
         createTableIfMissing: true,
      }),

      secret: process.env.SESSION_SECRET,

      resave: false,

      saveUninitialized: false,

      cookie: {
         httpOnly: true,
         secure: process.env.NODE_ENV === "production",
         sameSite: "lax",
         maxAge: 1000 * 60 * 60 * 24,
      },
   }),
);

const PORT = 3000;

app.get("/", (req, res) => {
   res.send("Breadcrumbs API is running");
});

app.post("/api/auth/register", async (req, res) => {
   try {
      // Get the submitted registration information
      const { name, email, password } = req.body || {};

      // Validate the required fields and types
      if (
         typeof name !== "string" ||
         typeof email !== "string" ||
         typeof password !== "string" ||
         !name.trim() ||
         !email.trim() ||
         !password.trim()
      ) {
         return res.status(400).json({
            message: "Valid name, email, and password are required",
         });
      }

      if (password.length < 8) {
         return res.status(400).json({
            message: "Password must be at least 8 characters",
         });
      }

      // Normalize the email to avoid case-related duplicates
      const normalizedEmail = email.trim().toLowerCase();

      // Check whether the email already exists
      const existingUser = await prisma.user.findUnique({
         where: { email: normalizedEmail },
      });

      if (existingUser) {
         return res.status(409).json({
            message: "An account with this email already exists",
         });
      }

      // Hash the password before storing it
      const passwordHash = await bcrypt.hash(password, 12);

      // Save the user in Supabase through Prisma
      const newUser = await prisma.user.create({
         data: {
            name: name.trim(),
            email: normalizedEmail,
            passwordHash,
         },
         select: {
            id: true,
            name: true,
            email: true,
            createdAt: true,
         },
      });

      // Return the new account information, excluding the password hash
      return res.status(201).json({
         message: "Account created successfully",
         user: newUser,
      });
   } catch (error) {
      // Handle a duplicate email in case of simultaneous requests
      if (error.code === "P2002") {
         return res.status(409).json({
            message: "An account with this email already exists",
         });
      }

      console.error("Registration error:", error);

      return res.status(500).json({
         message: "Unable to create account",
      });
   }
});

// Login endpoint
app.post("/api/auth/login", async (req, res) => {
   try {
      // 1. Get email and password from the request
      const { email, password } = req.body || {};

      // 2. Validate the information
      if (
         typeof email !== "string" ||
         typeof password !== "string" ||
         !email.trim() ||
         !password
      ) {
         return res.status(400).json({
            message: "Email and password are required",
         });
      }

      // 3. Normalize email
      const normalizedEmail = email.trim().toLowerCase();

      // 4. Find the user in the database
      const user = await prisma.user.findUnique({
         where: {
            email: normalizedEmail,
         },
      });

      // 5. Reject if user does not exist
      if (!user) {
         return res.status(401).json({
            message: "Invalid email or password",
         });
      }

      // 6. Compare password with stored hash
      const passwordMatches = await bcrypt.compare(password, user.passwordHash);

      // 7. Reject incorrect password
      if (!passwordMatches) {
         return res.status(401).json({
            message: "Invalid email or password",
         });
      }

      // 8. Return successful login response
      // Regenerate the session to prevent session fixation
      req.session.regenerate((err) => {
         if (err) {
            console.error("Session error:", err);

            return res.status(500).json({
               message: "Unable to create login session",
            });
         }

         // Store the authenticated user's ID in the session
         req.session.userId = user.id;

         // Save the session to PostgreSQL
         req.session.save((err) => {
            if (err) {
               console.error("Session save error:", err);

               return res.status(500).json({
                  message: "Unable to save login session",
               });
            }

            return res.status(200).json({
               message: "Login successful",
               user: {
                  id: user.id,
                  name: user.name,
                  email: user.email,
               },
            });
         });
      });
   } catch (error) {
      console.error("Login error:", error);

      return res.status(500).json({
         message: "Unable to log in",
      });
   }
});

// Check the currently logged-in user
app.get("/api/auth/me", async (req, res) => {
   try {
      // 1. Check whether the session contains a user ID
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      // 2. Find the user in the database
      const user = await prisma.user.findUnique({
         where: {
            id: req.session.userId,
         },
         select: {
            id: true,
            name: true,
            email: true,
         },
      });

      // 3. Check whether the user still exists
      if (!user) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      // 4. Return the logged-in user's information
      return res.status(200).json({
         message: "User is authenticated",
         user: user,
      });
   } catch (error) {
      console.error("Authentication check error:", error);

      return res.status(500).json({
         message: "Unable to verify authentication",
      });
   }
});

// update user profile
app.patch("/api/auth/me", async (req, res) => {
   try {
      // checks for valid session
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      // check for valid name input
      const { name } = req.body || {};

      if (typeof name !== "string" || !name.trim()) {
         return res.status(400).json({
            message: "A valid name is required",
         });
      }

      const trimmedName = name.trim();

      if (trimmedName.length > 25) {
         return res.status(400).json({
            message: "Name must be 25 characters or less",
         });
      }

      // update user name in prisma
      const user = await prisma.user.update({
         where: { id: req.session.userId },
         data: { name: trimmedName },
         select: {
            id: true,
            name: true,
            email: true,
         },
      });

      return res.status(200).json({
         message: "Profile updated",
         user,
      });
   } catch (error) {
      console.error("Profile update error:", error);

      return res.status(500).json({
         message: "Unable to update profile",
      });
   }
});
// Log out the currently authenticated user
app.post("/api/auth/logout", (req, res) => {
   // Check whether the user has an active login session
   if (!req.session.userId) {
      return res.status(401).json({
         message: "Not authenticated",
      });
   }

   // Destroy the session in PostgreSQL
   req.session.destroy((error) => {
      if (error) {
         console.error("Logout error:", error);

         return res.status(500).json({
            message: "Unable to log out",
         });
      }

      // Remove the session cookie from the browser
      res.clearCookie("connect.sid", {
         path: "/",
      });

      return res.status(200).json({
         message: "Logout successful",
      });
   });
});

// Search for other Breadcrumbs users
app.get("/api/users/search", async (req, res) => {
   try {
      // Require an authenticated user
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      const { q } = req.query;

      // Validate the search query
      if (typeof q !== "string" || q.trim().length < 2 || q.trim().length > 100) {
         return res.status(400).json({
            message: "Search must contain 2 to 100 characters",
         });
      }

      // Search for users by name
      const users = await prisma.user.findMany({
         where: {
            id: {
               not: req.session.userId,
            },
            name: {
               contains: q.trim(),
               mode: "insensitive",
            },
         },
         select: {
            id: true,
            name: true,
         },
         orderBy: [{ name: "asc" }, { id: "asc" }],
         take: 20,
      });

      res.set("Cache-Control", "no-store");

      return res.status(200).json({
         users,
      });
   } catch (error) {
      console.error("User search error:", error);

      return res.status(500).json({
         message: "Unable to search for users",
      });
   }
});

// Send a friend request
app.post("/api/friends/requests", async (req, res) => {
   try {
      // Require authentication
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      const requesterId = req.session.userId;
      const { receiverId } = req.body || {};

      // Validate the receiver ID
      if (
         !Number.isSafeInteger(receiverId) ||
         receiverId <= 0 ||
         receiverId > 2147483647
      ) {
         return res.status(400).json({
            message: "Invalid receiver ID",
         });
      }

      // Prevent users from requesting themselves
      if (requesterId === receiverId) {
         return res.status(400).json({
            message: "You cannot send yourself a friend request",
         });
      }

      // Verify that the receiving user exists
      const receiver = await prisma.user.findUnique({
         where: {
            id: receiverId,
         },
         select: {
            id: true,
         },
      });

      if (!receiver) {
         return res.status(404).json({
            message: "User not found",
         });
      }

      // Check for an existing friendship in either direction
      const existingFriendship = await prisma.friendship.findFirst({
         where: {
            OR: [
               { requesterId, receiverId },
               {
                  requesterId: receiverId,
                  receiverId: requesterId,
               },
            ],
         },
      });

      if (existingFriendship) {
         return res.status(409).json({
            message: "A friendship or request already exists",
            status: existingFriendship.status,
         });
      }

      // Create the friend request
      const friendship = await prisma.friendship.create({
         data: {
            requesterId,
            receiverId,
            status: "PENDING",
         },
      });

      return res.status(201).json({
         message: "Friend request sent successfully",
         friendship,
      });
   } catch (error) {
      // Handle simultaneous duplicate requests
      if (error.code === "P2002") {
         return res.status(409).json({
            message: "A friendship or request already exists",
         });
      }

      console.error("Friend request error:", error);

      return res.status(500).json({
         message: "Unable to send friend request",
      });
   }
});
// Get incoming pending friend requests
app.get("/api/friends/requests/incoming", async (req, res) => {
   try {
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      const requests = await prisma.friendship.findMany({
         where: {
            receiverId: req.session.userId,
            status: "PENDING",
         },
         select: {
            id: true,
            status: true,
            createdAt: true,
            requester: {
               select: {
                  id: true,
                  name: true,
               },
            },
         },
         orderBy: {
            createdAt: "desc",
         },
      });

      return res.status(200).json({
         requests,
      });
   } catch (error) {
      console.error("Incoming friend requests error:", error);

      return res.status(500).json({
         message: "Unable to retrieve incoming requests",
      });
   }
});
// Get outgoing pending friend requests
app.get("/api/friends/requests/outgoing", async (req, res) => {
   try {
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      const requests = await prisma.friendship.findMany({
         where: {
            requesterId: req.session.userId,
            status: "PENDING",
         },
         select: {
            id: true,
            status: true,
            createdAt: true,
            receiver: {
               select: {
                  id: true,
                  name: true,
               },
            },
         },
         orderBy: {
            createdAt: "desc",
         },
      });

      return res.status(200).json({
         requests,
      });
   } catch (error) {
      console.error("Outgoing friend requests error:", error);

      return res.status(500).json({
         message: "Unable to retrieve outgoing requests",
      });
   }
});
// Accept a pending friend request
app.patch("/api/friends/requests/:requestId/accept", async (req, res) => {
   try {
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      const requestId = Number(req.params.requestId);
      const userId = req.session.userId;

      // Validate the request ID
      if (!Number.isSafeInteger(requestId) || requestId <= 0 || requestId > 2147483647) {
         return res.status(400).json({
            message: "Invalid request ID",
         });
      }

      // Only the receiver can accept a pending request
      const result = await prisma.friendship.updateMany({
         where: {
            id: requestId,
            receiverId: userId,
            status: "PENDING",
         },
         data: {
            status: "ACCEPTED",
         },
      });

      if (result.count === 0) {
         return res.status(404).json({
            message: "Pending friend request not found",
         });
      }

      return res.status(200).json({
         message: "Friend request accepted successfully",
         requestId,
         status: "ACCEPTED",
      });
   } catch (error) {
      console.error("Accept friend request error:", error);

      return res.status(500).json({
         message: "Unable to accept friend request",
      });
   }
});
// Decline a pending friend request
app.patch("/api/friends/requests/:requestId/decline", async (req, res) => {
   try {
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      const requestId = Number(req.params.requestId);
      const userId = req.session.userId;

      // Validate the request ID
      if (!Number.isSafeInteger(requestId) || requestId <= 0 || requestId > 2147483647) {
         return res.status(400).json({
            message: "Invalid request ID",
         });
      }

      // Only the receiver can decline a pending request
      const result = await prisma.friendship.updateMany({
         where: {
            id: requestId,
            receiverId: userId,
            status: "PENDING",
         },
         data: {
            status: "DECLINED",
         },
      });

      if (result.count === 0) {
         return res.status(404).json({
            message: "Pending friend request not found",
         });
      }

      return res.status(200).json({
         message: "Friend request declined successfully",
         requestId,
         status: "DECLINED",
      });
   } catch (error) {
      console.error("Decline friend request error:", error);

      return res.status(500).json({
         message: "Unable to decline friend request",
      });
   }
});
// Get all accepted friends of the logged-in user
app.get("/api/friends", async (req, res) => {
   try {
      // Require authentication
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      const userId = req.session.userId;

      // Find accepted friendships in either direction
      const friendships = await prisma.friendship.findMany({
         where: {
            status: "ACCEPTED",
            OR: [{ requesterId: userId }, { receiverId: userId }],
         },
         select: {
            id: true,
            requesterId: true,
            updatedAt: true,
            requester: {
               select: {
                  id: true,
                  name: true,
               },
            },
            receiver: {
               select: {
                  id: true,
                  name: true,
               },
            },
         },
         orderBy: {
            updatedAt: "desc",
         },
      });

      // Return the other user in each friendship
      const friends = friendships.map((friendship) => {
         const friend =
            friendship.requesterId === userId
               ? friendship.receiver
               : friendship.requester;

         return {
            friendshipId: friendship.id,
            id: friend.id,
            name: friend.name,
            friendsSince: friendship.updatedAt,
         };
      });

      res.set("Cache-Control", "no-store");

      return res.status(200).json({
         friends,
         totalFriends: friends.length,
      });
   } catch (error) {
      console.error("Friends list error:", error);

      return res.status(500).json({
         message: "Unable to retrieve friends",
      });
   }
});
// Remove an accepted friendship
app.delete("/api/friends/:friendshipId", async (req, res) => {
   try {
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      const friendshipId = Number(req.params.friendshipId);
      const userId = req.session.userId;

      if (
         !Number.isSafeInteger(friendshipId) ||
         friendshipId <= 0 ||
         friendshipId > 2147483647
      ) {
         return res.status(400).json({
            message: "Invalid friendship ID",
         });
      }

      // Either participant can remove the friendship
      const result = await prisma.friendship.deleteMany({
         where: {
            id: friendshipId,
            status: "ACCEPTED",
            OR: [{ requesterId: userId }, { receiverId: userId }],
         },
      });

      if (result.count === 0) {
         return res.status(404).json({
            message: "Friendship not found",
         });
      }

      return res.status(200).json({
         message: "Friend removed successfully",
      });
   } catch (error) {
      console.error("Remove friend error:", error);

      return res.status(500).json({
         message: "Unable to remove friend",
      });
   }
});
// Cancel an outgoing pending friend request
app.delete("/api/friends/requests/:requestId", async (req, res) => {
   try {
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      const requestId = Number(req.params.requestId);
      const userId = req.session.userId;

      if (!Number.isSafeInteger(requestId) || requestId <= 0 || requestId > 2147483647) {
         return res.status(400).json({
            message: "Invalid request ID",
         });
      }

      // Only the sender can cancel a pending request
      const result = await prisma.friendship.deleteMany({
         where: {
            id: requestId,
            requesterId: userId,
            status: "PENDING",
         },
      });

      if (result.count === 0) {
         return res.status(404).json({
            message: "Pending outgoing request not found",
         });
      }

      return res.status(200).json({
         message: "Friend request canceled successfully",
      });
   } catch (error) {
      console.error("Cancel friend request error:", error);

      return res.status(500).json({
         message: "Unable to cancel friend request",
      });
   }
});

app.get("/api/preferences", async (req, res) => {
   try {
      // Check whether the user is logged in
      if (!req.session.userId) {
         return res.status(401).json({
            error: "Not authenticated",
         });
      }

      // Find preferences belonging to the logged-in user
      const preferences = await prisma.userPreference.findUnique({
         where: {
            userId: req.session.userId,
         },
      });

      // Return the user's preferences
      res.status(200).json({
         preferences: preferences,
      });
   } catch (error) {
      console.error("Error retrieving preferences:", error);

      res.status(500).json({
         error: "Failed to retrieve preferences",
      });
   }
});

app.put("/api/preferences", async (req, res) => {
   try {
      // Make sure the user is logged in
      if (!req.session.userId) {
         return res.status(401).json({
            error: "Not authenticated",
         });
      }

      // Get the preferences sent by the frontend
      const {
         budget,
         interests,
         boroughs,
         transportation,
         availableHours,
         maxTravelMinutes,
      } = req.body ?? {};

      // Validate the submitted values
      const validBoroughs = ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"];

      const validTransportation = ["Walking", "Subway", "Bus", "Biking", "Driving"];

      const validInteger = (value) =>
         value === null || (Number.isSafeInteger(value) && value >= 0);

      if (
         !validInteger(budget) ||
         !validInteger(availableHours) ||
         !validInteger(maxTravelMinutes) ||
         !Array.isArray(interests) ||
         !interests.every(
            (item) =>
               typeof item === "string" && item.trim().length > 0 && item.length <= 100,
         ) ||
         interests.length > 20 ||
         !Array.isArray(boroughs) ||
         !boroughs.every((item) => validBoroughs.includes(item)) ||
         boroughs.length > 5 ||
         !Array.isArray(transportation) ||
         !transportation.every((item) => validTransportation.includes(item)) ||
         transportation.length > validTransportation.length ||
         new Set(transportation).size !== transportation.length
      ) {
         return res.status(400).json({
            error: "Invalid preferences",
         });
      }

      // Create preferences if missing, otherwise update them
      const preferences = await prisma.userPreference.upsert({
         where: {
            userId: req.session.userId,
         },
         update: {
            budget,
            interests,
            boroughs,
            transportation,
            availableHours,
            maxTravelMinutes,
         },
         create: {
            userId: req.session.userId,
            budget,
            interests,
            boroughs,
            transportation,
            availableHours,
            maxTravelMinutes,
         },
      });

      res.status(200).json({ preferences });
   } catch (error) {
      console.error("Error saving preferences:", error);

      res.status(500).json({
         error: "Failed to save preferences",
      });
   }
});

// Create a new memory for the logged-in user
app.post("/api/memories", async (req, res) => {
   try {
      // Check whether the user is authenticated
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      // Get the memory information
      const {
         title,
         description,
         location,
         latitude,
         longitude,
         visibility = "PRIVATE",
      } = req.body || {};

      if (!["PRIVATE", "FRIENDS"].includes(visibility)) {
         return res.status(400).json({
            message: "Visibility must be PRIVATE or FRIENDS",
         });
      }

      // Validate required text fields
      if (
         typeof title !== "string" ||
         !title.trim() ||
         title.trim().length > 100 ||
         typeof location !== "string" ||
         !location.trim() ||
         location.trim().length > 200 ||
         (description !== undefined &&
            description !== null &&
            (typeof description !== "string" || description.length > 1000))
      ) {
         return res.status(400).json({
            message: "Invalid memory information",
         });
      }

      // Validate optional coordinates
      const validCoordinate = (value, min, max) =>
         value === undefined ||
         value === null ||
         (typeof value === "number" &&
            Number.isFinite(value) &&
            value >= min &&
            value <= max);

      if (!validCoordinate(latitude, -90, 90) || !validCoordinate(longitude, -180, 180)) {
         return res.status(400).json({
            message: "Invalid coordinates",
         });
      }

      // Create the memory in Supabase PostgreSQL
      const memory = await prisma.memory.create({
         data: {
            userId: req.session.userId,
            title: title.trim(),
            description: description?.trim() || null,
            location: location.trim(),
            latitude: latitude ?? null,
            longitude: longitude ?? null,
            visibility: visibility,
         },
      });

      // Return the created memory
      return res.status(201).json({
         message: "Memory created successfully",
         memory,
      });
   } catch (error) {
      console.error("Memory creation error:", error);

      return res.status(500).json({
         message: "Unable to create memory",
      });
   }
});

// Get all memories belonging to the logged-in user
app.get("/api/memories", async (req, res) => {
   try {
      // Check whether the user is logged in
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      // Retrieve only this user's memories
      const memories = await prisma.memory.findMany({
         where: {
            userId: req.session.userId,
         },
         include: {
            photos: {
               select: {
                  id: true,
                  createdAt: true,
               },
            },
         },
         orderBy: {
            createdAt: "desc",
         },
      });

      return res.status(200).json({
         memories,
      });
   } catch (error) {
      console.error("Error retrieving memories:", error);

      return res.status(500).json({
         message: "Unable to retrieve memories",
      });
   }
});
// Get memories shared by accepted friends
app.get("/api/memories/friends", async (req, res) => {
   try {
      // Require authentication
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      const userId = req.session.userId;

      // Find shared memories belonging to accepted friends
      const memories = await prisma.memory.findMany({
         where: {
            visibility: "FRIENDS",
            userId: {
               not: userId,
            },
            user: {
               is: {
                  OR: [
                     {
                        sentFriendRequests: {
                           some: {
                              receiverId: userId,
                              status: "ACCEPTED",
                           },
                        },
                     },
                     {
                        receivedFriendRequests: {
                           some: {
                              requesterId: userId,
                              status: "ACCEPTED",
                           },
                        },
                     },
                  ],
               },
            },
         },
         include: {
            user: {
               select: {
                  id: true,
                  name: true,
               },
            },
            photos: {
               select: {
                  id: true,
                  createdAt: true,
               },
            },
         },
         orderBy: {
            createdAt: "desc",
         },
      });

      res.set("Cache-Control", "no-store");

      return res.status(200).json({
         memories,
         totalMemories: memories.length,
      });
   } catch (error) {
      console.error("Get friends memories error:", error);

      return res.status(500).json({
         message: "Unable to retrieve friends' memories",
      });
   }
});

// Update the visibility of an existing memory
app.patch("/api/memories/:memoryId/visibility", async (req, res) => {
   try {
      // Require authentication
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      const userId = req.session.userId;
      const memoryId = Number(req.params.memoryId);
      const { visibility } = req.body || {};

      // Validate memory ID
      if (!Number.isSafeInteger(memoryId) || memoryId <= 0 || memoryId > 2147483647) {
         return res.status(400).json({
            message: "Invalid memory ID",
         });
      }

      // Validate visibility
      if (!["PRIVATE", "FRIENDS"].includes(visibility)) {
         return res.status(400).json({
            message: "Visibility must be PRIVATE or FRIENDS",
         });
      }

      // Only the memory owner can update visibility
      const result = await prisma.memory.updateMany({
         where: {
            id: memoryId,
            userId,
         },
         data: {
            visibility,
         },
      });

      if (result.count === 0) {
         return res.status(404).json({
            message: "Memory not found",
         });
      }

      return res.status(200).json({
         message: "Memory visibility updated successfully",
         memoryId,
         visibility,
      });
   } catch (error) {
      console.error("Update memory visibility error:", error);

      return res.status(500).json({
         message: "Unable to update memory visibility",
      });
   }
});

app.post("/api/memories/:memoryId/photos", (req, res) => {
   // Authenticate before processing any uploaded files
   if (!req.session.userId) {
      return res.status(401).json({
         message: "Not authenticated",
      });
   }

   upload.array("photos", 6)(req, res, async (uploadError) => {
      if (uploadError) {
         // File exceeds the 10 MB upload limit
         if (uploadError.code === "LIMIT_FILE_SIZE") {
            return res.status(413).json({
               message: "Photo must be 10 MB or smaller",
            });
         }

         // More than 6 photos or an unexpected file field
         if (
            uploadError.code === "LIMIT_FILE_COUNT" ||
            uploadError.code === "LIMIT_UNEXPECTED_FILE"
         ) {
            return res.status(400).json({
               message: "Maximum 6 photos per upload",
            });
         }

         // Unsupported file types or other upload errors
         return res.status(400).json({
            message: uploadError.message || "Invalid photo upload",
         });
      }

      const memoryId = Number(req.params.memoryId);
      const userId = req.session.userId;
      const files = req.files || [];

      if (!Number.isSafeInteger(memoryId) || memoryId <= 0) {
         return res.status(400).json({
            message: "Invalid memory ID",
         });
      }

      if (files.length === 0) {
         return res.status(400).json({
            message: "At least one photo is required",
         });
      }

      // Track files uploaded during this request for cleanup
      const uploadedPaths = [];

      try {
         // Process images before accessing Storage
         const processedPhotos = await Promise.all(files.map(processMemoryPhoto));

         // Serialize uploads for this user using a database lock
         const photos = await prisma.$transaction(
            async (tx) => {
               await tx.$queryRaw`
                    SELECT id FROM "User"
                    WHERE id = ${userId}
                    FOR UPDATE
                `;

               // Verify ownership
               const memory = await tx.memory.findFirst({
                  where: {
                     id: memoryId,
                     userId,
                  },
               });

               if (!memory) {
                  const error = new Error("Memory not found");
                  error.status = 404;
                  throw error;
               }

               const [memoryCount, userCount] = await Promise.all([
                  tx.memoryPhoto.count({
                     where: { memoryId },
                  }),
                  tx.memoryPhoto.count({
                     where: {
                        memory: { userId },
                     },
                  }),
               ]);

               if (memoryCount + files.length > 6 || userCount + files.length > 30) {
                  const error = new Error(
                     "Photo limit exceeded (6 per memory, 30 per user)",
                  );
                  error.status = 409;
                  throw error;
               }

               const savedPhotos = [];

               for (const buffer of processedPhotos) {
                  const storagePath = await uploadMemoryPhoto(userId, memoryId, buffer);

                  uploadedPaths.push(storagePath);

                  const photo = await tx.memoryPhoto.create({
                     data: {
                        memoryId,
                        storagePath,
                     },
                     select: {
                        id: true,
                        createdAt: true,
                     },
                  });

                  savedPhotos.push(photo);
               }

               return savedPhotos;
            },
            {
               maxWait: 10000,
               timeout: 60000,
            },
         );

         return res.status(201).json({
            message: "Photos uploaded successfully",
            photos,
         });
      } catch (error) {
         // Remove uploaded files if the transaction failed
         for (const path of uploadedPaths) {
            try {
               await deleteMemoryPhoto(path);
            } catch (cleanupError) {
               console.error("Photo cleanup failed:", cleanupError);
            }
         }

         console.error("Memory photo upload error:", error);

         return res.status(error.status || 500).json({
            message: error.status ? error.message : "Unable to upload photos",
         });
      }
   });
});

// Generate a temporary URL for an authorized memory photo
app.get("/api/memories/:memoryId/photos/:photoId/url", async (req, res) => {
   try {
      // Check whether the user is logged in
      if (!req.session.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      const userId = req.session.userId;
      const memoryId = Number(req.params.memoryId);
      const photoId = Number(req.params.photoId);

      // Validate both IDs
      if (
         !Number.isSafeInteger(memoryId) ||
         memoryId <= 0 ||
         memoryId > 2147483647 ||
         !Number.isSafeInteger(photoId) ||
         photoId <= 0 ||
         photoId > 2147483647
      ) {
         return res.status(400).json({
            message: "Invalid memory or photo ID",
         });
      }

      // Find photo only if the user has permission to access it
      const photo = await prisma.memoryPhoto.findFirst({
         where: {
            id: photoId,
            memoryId,
            memory: {
               is: {
                  OR: [
                     // Owner can access their own photos
                     {
                        userId,
                     },

                     // Accepted friends can access FRIENDS photos
                     {
                        visibility: "FRIENDS",
                        user: {
                           is: {
                              OR: [
                                 {
                                    sentFriendRequests: {
                                       some: {
                                          receiverId: userId,
                                          status: "ACCEPTED",
                                       },
                                    },
                                 },
                                 {
                                    receivedFriendRequests: {
                                       some: {
                                          requesterId: userId,
                                          status: "ACCEPTED",
                                       },
                                    },
                                 },
                              ],
                           },
                        },
                     },
                  ],
               },
            },
         },
         select: {
            id: true,
            storagePath: true,
         },
      });

      // Photo does not exist or user lacks permission
      if (!photo) {
         return res.status(404).json({
            message: "Photo not found",
         });
      }

      // Generate a signed URL valid for 5 minutes
      const { data, error } = await supabase.storage
         .from(storageBucket)
         .createSignedUrl(photo.storagePath, 300);

      if (error || !data?.signedUrl) {
         console.error("Signed URL error:", error);

         return res.status(500).json({
            message: "Unable to generate photo URL",
         });
      }

      // Prevent caching the signed URL response
      res.set("Cache-Control", "no-store");

      return res.status(200).json({
         photoId,
         url: data.signedUrl,
         expiresIn: 300,
      });
   } catch (error) {
      console.error("Photo URL error:", error);

      return res.status(500).json({
         message: "Unable to retrieve photo URL",
      });
   }
});

app.delete("/api/memories/:memoryId/photos/:photoId", async (req, res) => {
   try {
      // Require an authenticated user
      if (!req.session?.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      const userId = req.session.userId;
      const memoryId = Number(req.params.memoryId);
      const photoId = Number(req.params.photoId);

      // Validate the requested IDs
      if (
         !Number.isSafeInteger(memoryId) ||
         memoryId <= 0 ||
         !Number.isSafeInteger(photoId) ||
         photoId <= 0
      ) {
         return res.status(400).json({
            message: "Invalid memory or photo ID",
         });
      }

      // Only find photos owned by the logged-in user
      const photo = await prisma.memoryPhoto.findFirst({
         where: {
            id: photoId,
            memoryId,
            memory: {
               userId,
            },
         },
         select: {
            id: true,
            storagePath: true,
         },
      });

      if (!photo) {
         return res.status(404).json({
            message: "Photo not found",
         });
      }

      // Remove the photo from private Supabase Storage
      await deleteMemoryPhoto(photo.storagePath);

      // Remove its database record, scoped to the same photo
      const result = await prisma.memoryPhoto.deleteMany({
         where: {
            id: photoId,
            memoryId,
            memory: {
               userId,
            },
         },
      });

      if (result.count === 0) {
         console.error("Photo file removed but database record was not deleted", {
            photoId,
            memoryId,
         });

         return res.status(500).json({
            message: "Photo file removed, but database cleanup failed",
         });
      }

      return res.status(200).json({
         message: "Photo deleted successfully",
         photoId,
      });
   } catch (error) {
      console.error("Delete photo error:", error);

      return res.status(500).json({
         message: "Unable to delete photo",
      });
   }
});

app.delete("/api/memories/:memoryId", async (req, res) => {
   try {
      if (!req.session?.userId) {
         return res.status(401).json({
            message: "Not authenticated",
         });
      }

      const memoryId = Number(req.params.memoryId);
      const userId = req.session.userId;

      if (!Number.isSafeInteger(memoryId) || memoryId <= 0) {
         return res.status(400).json({
            message: "Invalid memory ID",
         });
      }

      // Verify ownership and retrieve associated photos
      const memory = await prisma.memory.findFirst({
         where: {
            id: memoryId,
            userId,
         },
         include: {
            photos: {
               select: {
                  id: true,
                  storagePath: true,
               },
            },
         },
      });

      if (!memory) {
         return res.status(404).json({
            message: "Memory not found",
         });
      }

      // Delete all associated photos from private Storage
      for (const photo of memory.photos) {
         await deleteMemoryPhoto(photo.storagePath);
      }

      // Delete photo records and memory in one database transaction
      await prisma.$transaction(async (tx) => {
         await tx.memoryPhoto.deleteMany({
            where: {
               memoryId,
               memory: {
                  userId,
               },
            },
         });

         const deleted = await tx.memory.deleteMany({
            where: {
               id: memoryId,
               userId,
            },
         });

         if (deleted.count !== 1) {
            throw new Error("Memory was not deleted");
         }
      });

      return res.status(200).json({
         message: "Memory deleted successfully",
         memoryId,
         photosDeleted: memory.photos.length,
      });
   } catch (error) {
      console.error("Delete memory error:", error);

      return res.status(500).json({
         message: "Unable to delete memory",
      });
   }
});

const parsePositiveInt = (value) => {
   const parsed = Number(value);
   return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
};

// checking access for users accessing
async function getItineraryAccess(itineraryId, userId) {
   return prisma.itinerary.findUnique({
      where: { id: itineraryId },
      select: {
         ownerId: true,
         members: {
            where: { userId, status: "ACCEPTED" },
            select: { role: true },
         },
      },
   });
}

function canEditItinerary(access, userId) {
   return (
      access.ownerId === userId ||
      access.members.some((member) => member.role === "EDITOR")
   );
}

const PLACE_CATEGORIES = [
   "Food & Drink",
   "Arts & Culture",
   "Nature & Outdoors",
   "History & Landmarks",
   "Entertainment",
   "Shopping & Fashion",
   "Wellness",
   "Sports & Recreation",
   "Community",
   "Other",
];

function getPlaceCategory(types = []) {
   const categoryTypes = [
      {
         category: "Food & Drink",
         types: [
            "restaurant",
            "bar",
            "cafe",
            "bakery",
            "meal_takeaway",
            "meal_delivery",
            "coffee_shop",
         ],
      },
      {
         category: "Arts & Culture",
         types: ["museum", "art_gallery", "performing_arts_theater", "cultural_landmark"],
      },
      {
         category: "Nature & Outdoors",
         types: ["park", "national_park", "garden", "hiking_area", "beach", "campground"],
      },
      {
         category: "History & Landmarks",
         types: ["historical_landmark", "monument", "tourist_attraction"],
      },
      {
         category: "Entertainment",
         types: [
            "amusement_park",
            "bowling_alley",
            "adventure_sports_center",
            "movie_theater",
            "casino",
            "night_club",
            "observation_wheel",
         ],
      },
      {
         category: "Shopping & Fashion",
         types: ["clothing_store", "shopping_mall", "department_store", "store"],
      },
      {
         category: "Wellness",
         types: ["spa", "beauty_salon", "massage", "yoga"],
      },
      {
         category: "Sports & Recreation",
         types: [
            "sports_complex",
            "stadium",
            "arena",
            "sports_activity_location",
            "golf_course",
            "gym",
            "fitness_center",
         ],
      },
      {
         category: "Community",
         types: ["community_center", "social_services", "place_of_worship"],
      },
   ];

   const match = categoryTypes.find(({ types: categoryTypeNames }) =>
      types.some((type) => categoryTypeNames.includes(type)),
   );

   return match?.category ?? "Other";
}

// create an itinerary
app.post("/api/itineraries", async (req, res) => {
   if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
   }

   const { title, date } = req.body ?? {};

   if (
      typeof title !== "string" ||
      !title.trim() ||
      title.trim().length > 100 ||
      typeof date !== "string"
   ) {
      return res.status(400).json({ error: "Invalid itinerary" });
   }

   const parsedDate = new Date(date);
   if (!Number.isFinite(parsedDate.getTime())) {
      return res.status(400).json({ error: "Invalid itinerary date" });
   }

   try {
      const itinerary = await prisma.itinerary.create({
         data: {
            ownerId: req.session.userId,
            title: title.trim(),
            date: parsedDate,
         },
      });
      return res.status(201).json({ itinerary });
   } catch (error) {
      console.error("Creating itinerary failed: ", error);
      return res.status(500).json({
         error: "Unable to create itinerary",
      });
   }
});

// list owned/shared itineraries
app.get("/api/itineraries", async (req, res) => {
   if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
   }

   try {
      const itineraries = await prisma.itinerary.findMany({
         where: {
            OR: [
               { ownerId: req.session.userId },
               {
                  members: {
                     some: {
                        userId: req.session.userId,
                        status: "ACCEPTED",
                     },
                  },
               },
            ],
         },
         select: {
            id: true,
            title: true,
            date: true,
            createdAt: true,
            updatedAt: true,
            owner: {
               select: {
                  id: true,
                  name: true,
               },
            },
            members: {
               where: {
                  status: "ACCEPTED",
               },
               select: {
                  role: true,
                  status: true,
                  invitedAt: true,
                  user: {
                     select: {
                        id: true,
                        name: true,
                     },
                  },
               },
            },
            stops: {
               orderBy: [{ position: "asc" }, { id: "asc" }],
               select: {
                  id: true,
                  placeId: true,
                  placeName: true,
                  address: true,
                  latitude: true,
                  longitude: true,
                  category: true,
                  position: true,
                  note: true,
                  addedAt: true,
               },
            },
         },
         orderBy: [{ date: "asc" }, { id: "asc" }],
      });
      return res.json({ itineraries });
   } catch (error) {
      console.error("Retrieving itineraries failed:", error);
      return res.status(500).json({
         error: "Unable to retrieve itineraries",
      });
   }
});

// get one itinerary
app.get("/api/itineraries/:id", async (req, res) => {
   if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
   }

   const itineraryId = parsePositiveInt(req.params.id);
   if (!itineraryId) {
      return res.status(400).json({ error: "Invalid itinerary ID" });
   }

   try {
      const access = await getItineraryAccess(itineraryId, req.session.userId);
      if (!access) {
         return res.status(404).json({ error: "Itinerary not found" });
      }

      const canView = access.ownerId === req.session.userId || access.members.length > 0;
      if (!canView) {
         return res.status(403).json({ error: "You cannot view this itinerary" });
      }

      const itinerary = await prisma.itinerary.findUnique({
         where: { id: itineraryId },
         select: {
            id: true,
            title: true,
            date: true,
            createdAt: true,
            updatedAt: true,
            owner: {
               select: {
                  id: true,
                  name: true,
               },
            },
            members: {
               select: {
                  status: true,
                  role: true,
                  invitedAt: true,
                  user: {
                     select: {
                        id: true,
                        name: true,
                     },
                  },
               },
            },
            stops: {
               orderBy: [{ position: "asc" }, { id: "asc" }],
               select: {
                  id: true,
                  placeId: true,
                  placeName: true,
                  address: true,
                  latitude: true,
                  longitude: true,
                  category: true,
                  position: true,
                  note: true,
                  addedAt: true,
               },
            },
         },
      });
      return res.json({ itinerary });
   } catch (error) {
      console.error("Retrieving itinerary failed:", error);
      return res.status(500).json({
         error: "Unable to retrieve itinerary",
      });
   }
});

// update itinerary
app.patch("/api/itineraries/:id", async (req, res) => {
   if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
   }

   const itineraryId = parsePositiveInt(req.params.id);
   if (!itineraryId) {
      return res.status(400).json({ error: "Invalid itinerary ID" });
   }

   const body = req.body ?? {};
   const hasTitle = Object.prototype.hasOwnProperty.call(body, "title");
   const hasDate = Object.prototype.hasOwnProperty.call(body, "date");

   if (!hasTitle && !hasDate) {
      return res.status(400).json({ error: "Nothing to update" });
   }

   const updateData = {};

   if (hasTitle) {
      if (
         typeof body.title !== "string" ||
         !body.title.trim() ||
         body.title.trim().length > 100
      ) {
         return res.status(400).json({ error: "Invalid title" });
      }
      updateData.title = body.title.trim();
   }

   if (hasDate) {
      const parsedDate = new Date(body.date);
      if (!Number.isFinite(parsedDate.getTime())) {
         return res.status(400).json({ error: "Invalid date" });
      }
      updateData.date = parsedDate;
   }

   try {
      const access = await getItineraryAccess(itineraryId, req.session.userId);

      if (!access) {
         return res.status(404).json({ error: "Itinerary not found" });
      }

      if (!canEditItinerary(access, req.session.userId)) {
         return res.status(403).json({
            error: "You cannot edit this itinerary",
         });
      }

      const itinerary = await prisma.itinerary.update({
         where: { id: itineraryId },
         data: updateData,
      });
      return res.json({ itinerary });
   } catch (error) {
      console.error("Updating itinerary failed:", error);
      return res.status(500).json({
         error: "Unable to update itinerary",
      });
   }
});

// adding stop to itinerary
app.post("/api/itineraries/:id/stops", async (req, res) => {
   if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
   }

   const itineraryId = parsePositiveInt(req.params.id);
   if (!itineraryId) {
      return res.status(400).json({ error: "Invalid itinerary ID" });
   }

   const body = req.body ?? {};
   const placeName =
      typeof body.placeName === "string"
         ? body.placeName.trim()
         : typeof body.name === "string"
           ? body.name.trim()
           : "";

   if (
      typeof body.placeId !== "string" ||
      !body.placeId.trim() ||
      !placeName ||
      !PLACE_CATEGORIES.includes(body.category) ||
      (body.latitude != null && !Number.isFinite(body.latitude)) ||
      (body.longitude != null && !Number.isFinite(body.longitude))
   ) {
      return res.status(400).json({ error: "Invalid place" });
   }

   try {
      const access = await getItineraryAccess(itineraryId, req.session.userId);
      if (!access) {
         return res.status(404).json({
            error: "Itinerary not found",
         });
      }

      if (!canEditItinerary(access, req.session.userId)) {
         return res.status(403).json({
            error: "You cannot edit this itinerary",
         });
      }
      const maxPosition = await prisma.itineraryStop.aggregate({
         where: { itineraryId },
         _max: { position: true },
      });

      const stop = await prisma.itineraryStop.create({
         data: {
            itineraryId,
            placeId: body.placeId.trim(),
            placeName,
            address: typeof body.address === "string" ? body.address.trim() : null,
            latitude: body.latitude ?? null,
            longitude: body.longitude ?? null,
            category: body.category,
            position: (maxPosition._max.position ?? -1) + 1,
         },
      });
      return res.status(201).json({ stop });
   } catch (error) {
      if (error.code === "P2002") {
         return res.status(409).json({
            error: "That place is already in this itinerary",
         });
      }

      console.error("Adding itinerary stop failed:", error);
      return res.status(500).json({ error: "Unable to add place" });
   }
});

// remove stop
app.delete("/api/itineraries/:id/stops/:stopId", async (req, res) => {
   if (!req.session.userId) {
      return res.status(401).json({
         error: "Not authenticated",
      });
   }

   const itineraryId = parsePositiveInt(req.params.id);
   const stopId = parsePositiveInt(req.params.stopId);
   if (!itineraryId || !stopId) {
      return res.status(400).json({ error: "Invalid itinerary or stop ID" });
   }

   try {
      const access = await getItineraryAccess(itineraryId, req.session.userId);

      if (!access) {
         return res.status(404).json({
            error: "Itinerary not found",
         });
      }

      if (!canEditItinerary(access, req.session.userId)) {
         return res.status(403).json({
            error: "You cannot edit this itinerary",
         });
      }

      const deleted = await prisma.itineraryStop.deleteMany({
         where: {
            id: stopId,
            itineraryId,
         },
      });

      if (deleted.count === 0) {
         return res.status(404).json({
            error: "Stop not found",
         });
      }

      return res.json({
         message: "Stop removed",
         stopId,
      });
   } catch (error) {
      console.error("Removing itinerary stop failed:", error);
      return res.status(500).json({
         error: "Unable to remove stop",
      });
   }
});

// update friend role
app.patch("/api/itineraries/:id/members/:userId", async (req, res) => {
   if (!req.session.userId) {
      return res.status(401).json({ error: "Not authenticated" });
   }

   const itineraryId = parsePositiveInt(req.params.id);
   const memberUserId = parsePositiveInt(req.params.userId);
   const role = req.body?.role;

   if (!itineraryId || !memberUserId || !["EDITOR", "VIEWER"].includes(role)) {
      return res.status(400).json({
         error: "Invalid itinerary member",
      });
   }

   try {
      const access = await getItineraryAccess(itineraryId, req.session.userId);

      if (!access) {
         return res.status(404).json({
            error: "Itinerary not found",
         });
      }

      if (access.ownerId !== req.session.userId) {
         return res.status(403).json({
            error: "Only the owner can change friend roles",
         });
      }

      const membership = await prisma.itineraryMember.findUnique({
         where: {
            itineraryId_userId: {
               itineraryId,
               userId: memberUserId,
            },
         },
         select: {
            status: true,
         },
      });

      if (!membership) {
         return res.status(404).json({
            error: "Itinerary member not found",
         });
      }

      if (membership.status !== "ACCEPTED") {
         return res.status(409).json({
            error: "The invitation must be accepted first",
         });
      }

      const member = await prisma.itineraryMember.update({
         where: {
            itineraryId_userId: {
               itineraryId,
               userId: memberUserId,
            },
         },
         data: { role },
      });

      return res.json({ member });
   } catch (error) {
      console.error("Updating itinerary member failed:", error);
      return res.status(500).json({
         error: "Unable to update friend role",
      });
   }
});

// invite accepted friend
app.post("/api/itineraries/:id/invitations", async (req, res) => {
   if (!req.session.userId) {
      return res.status(401).json({
         error: "Not authenticated",
      });
   }

   const itineraryId = parsePositiveInt(req.params.id);
   const inviteeId = parsePositiveInt(req.body?.userId);
   if (!itineraryId || !inviteeId) {
      return res.status(400).json({
         error: "Invalid itinerary or user ID",
      });
   }

   try {
      const access = await getItineraryAccess(itineraryId, req.session.userId);

      if (!access) {
         return res.status(404).json({
            error: "Itinerary not found",
         });
      }

      if (!canEditItinerary(access, req.session.userId)) {
         return res.status(403).json({
            error: "You cannot invite users",
         });
      }

      if (inviteeId === access.ownerId) {
         return res.status(409).json({ error: "Already a member" });
      }

      const invitee = await prisma.user.findUnique({
         where: { id: inviteeId },
         select: { id: true },
      });
      if (!invitee) {
         return res.status(404).json({ error: "User not found" });
      }

      const friendship = await prisma.friendship.findFirst({
         where: {
            status: "ACCEPTED",
            OR: [
               {
                  requesterId: req.session.userId,
                  receiverId: inviteeId,
               },
               {
                  requesterId: inviteeId,
                  receiverId: req.session.userId,
               },
            ],
         },
         select: { id: true },
      });
      if (!friendship) {
         return res.status(403).json({
            error: "You can only invite accepted friends only",
         });
      }

      const existing = await prisma.itineraryMember.findUnique({
         where: {
            itineraryId_userId: {
               itineraryId,
               userId: inviteeId,
            },
         },
      });
      if (existing && (existing.status === "PENDING" || existing.status === "ACCEPTED")) {
         return res.status(409).json({
            error: "User has already been invited",
         });
      }

      let member;
      if (existing?.status === "DECLINED") {
         member = await prisma.itineraryMember.update({
            where: {
               itineraryId_userId: {
                  itineraryId,
                  userId: inviteeId,
               },
            },
            data: {
               status: "PENDING",
               role: "EDITOR",
            },
         });
      } else {
         member = await prisma.itineraryMember.create({
            data: {
               itineraryId,
               userId: inviteeId,
               status: "PENDING",
               role: "EDITOR",
            },
         });
      }
      return res.status(201).json({ invitation: member });
   } catch (error) {
      if (error.code === "P2002") {
         return res.status(409).json({
            error: "User has already been invited",
         });
      }

      console.error("Creating itinerary invitation failed:", error);
      return res.status(500).json({
         error: "Unable to invite user",
      });
   }
});

// list pending invitation for sign-in user
app.get("/api/itinerary-invitation", async (req, res) => {
   if (!req.session.userId) {
      return res.status(401).json({
         error: "Not authenticated",
      });
   }

   try {
      const invitations = await prisma.itineraryMember.findMany({
         where: {
            userId: req.session.userId,
            status: "PENDING",
         },
         select: {
            status: true,
            role: true,
            invitedAt: true,
            itinerary: {
               select: {
                  id: true,
                  title: true,
                  date: true,
                  owner: {
                     select: {
                        id: true,
                        name: true,
                     },
                  },
               },
            },
         },
         orderBy: {
            invitedAt: "desc",
         },
      });

      return res.json({ invitations });
   } catch (error) {
      console.error("Retrieving itinerary invitations failed:", error);
      return res.status(500).json({
         error: "Unable to retrieve invitations",
      });
   }
});

// accept / decline invitation
app.patch("/api/itineraries/:id/invitation", async (req, res) => {
   if (!req.session.userId) {
      return res.status(401).json({
         error: "Not authenticated",
      });
   }

   const itineraryId = parsePositiveInt(req.params.id);
   const decision = req.body?.decision;

   if (!itineraryId || !["accept", "decline"].includes(decision)) {
      return res.status(400).json({
         error: "Invalid invitation response",
      });
   }

   try {
      const membership = await prisma.itineraryMember.findUnique({
         where: {
            itineraryId_userId: {
               itineraryId,
               userId: req.session.userId,
            },
         },
         select: {
            status: true,
         },
      });

      if (!membership) {
         return res.status(404).json({
            error: "Invitation not found",
         });
      }
      if (membership.status !== "PENDING") {
         return res.status(409).json({
            error: "Invitation has already been answered",
         });
      }

      const invitation = await prisma.itineraryMember.update({
         where: {
            itineraryId_userId: {
               itineraryId,
               userId: req.session.userId,
            },
         },
         data: {
            status: decision === "accept" ? "ACCEPTED" : "DECLINED",
         },
      });

      return res.json({ invitation });
   } catch (error) {
      console.error("Responding to itinerary invitation failed:", error);
      return res.status(500).json({
         error: "Unable to respond to invitation",
      });
   }
});

// recommendations endpoints
const GOOGLE_PLACE_TYPES = {
   restaurant: "restaurant",
   attraction: "tourist_attraction",
};

const INTEREST_SEARCH_TERMS = {
   restaurant: {
      "Food & Drink": "dining food restaurant drinks",
   },
   attraction: {
      "Arts & Culture": "art museum gallery theatre cultural dance",
      "Nature & Outdoors": "park outdoor nature hiking",
      "History & Landmarks": "historic landmark museum statue",
      Entertainment: "cinema arcade amusement entertainment",
      "Shopping & Fashion": "fashion district shopping mall clothing",
      Wellness: "spa wellness makeup skincare facials massages",
      "Sports & Recreation": "sports recreation gym yoga dance",
      Community: "community center social services volunteer",
      Other: "",
   },
};

const INTEREST_CATEGORY_MAP = {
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

const configuredPlacesDailyLimit = Number.parseInt(
   process.env.GOOGLE_PLACES_DAILY_LIMIT ?? "100",
   10,
);
const GOOGLE_PLACES_DAILY_LIMIT =
   Number.isFinite(configuredPlacesDailyLimit) && configuredPlacesDailyLimit > 0
      ? configuredPlacesDailyLimit
      : 100;

const googlePlacesQuota = {
   dateKey: "",
   calls: 0,
};

const getUtcDateKey = () => new Date().toISOString().slice(0, 10);

const reserveGooglePlacesCall = () => {
   const dateKey = getUtcDateKey();

   if (googlePlacesQuota.dateKey !== dateKey) {
      googlePlacesQuota.dateKey = dateKey;
      googlePlacesQuota.calls = 0;
   }

   if (googlePlacesQuota.calls >= GOOGLE_PLACES_DAILY_LIMIT) {
      const error = new Error("Google Places daily limit reached");
      error.code = "GOOGLE_PLACES_DAILY_LIMIT";
      throw error;
   }

   googlePlacesQuota.calls += 1;
};

// recommendations using Google API
app.get("/api/recommendations", async (req, res) => {
   if (!req.session.userId) {
      return res.status(401).json({ error: "Not autheticated" });
   }

   const { category, q = "", borough = "", interest = "" } = req.query;
   const validBoroughs = ["Manhattan", "Brooklyn", "Queens", "Bronx", "Staten Island"];
   const validInterests = Object.keys(INTEREST_SEARCH_TERMS[category] ?? {});

   if (
      typeof category !== "string" ||
      !Object.prototype.hasOwnProperty.call(GOOGLE_PLACE_TYPES, category) ||
      typeof q !== "string" ||
      q.length > 100 ||
      typeof borough !== "string" ||
      typeof interest !== "string" ||
      (borough && !validBoroughs.includes(borough)) ||
      (interest && !validInterests.includes(interest))
   ) {
      return res.status(400).json({ error: "Invalid search" });
   }

   const allowedCategories = INTEREST_CATEGORY_MAP[interest];
   if (allowedCategories && !allowedCategories.includes(category)) {
      return res.json({ recommendations: [] });
   }

   const apiKey = process.env.GOOGLE_MAPS_API_KEY;
   if (!apiKey) {
      console.error("GOOGLE_MAPS_API_KEY is not configured");
      return res.status(500).json({ error: "Places search is not configured" });
   }

   try {
      const preferences = await prisma.userPreference.findUnique({
         where: { userId: req.session.userId },
         select: { interests: true, boroughs: true },
      });

      const interests = interest ? [interest] : (preferences?.interests ?? []);
      const boroughs = borough ? [borough] : (preferences?.boroughs ?? []);
      const interestTerms = interests
         .map((interest) => INTEREST_SEARCH_TERMS[category]?.[interest])
         .filter(Boolean)
         .slice(0, 3)
         .join(" ");
      const hasPreferences = interestTerms.length > 0 || boroughs.length > 0;

      const categoryText = category === "restaurant" ? "restaurant" : "attraction";
      const userQuery = q.trim();
      const locations = boroughs.length > 0 ? boroughs : ["New York, NY"];

      const personalizedQueries = locations.map((location) =>
         [userQuery, interestTerms, categoryText, "in", location]
            .filter(Boolean)
            .join(" "),
      );
      const generalQuery = [userQuery, categoryText, "in New York, NY"]
         .filter(Boolean)
         .join(" ");

      const searchPlaces = async (textQuery) => {
         reserveGooglePlacesCall();

         const response = await fetch(
            "https://places.googleapis.com/v1/places:searchText",
            {
               method: "POST",
               headers: {
                  "Content-Type": "application/json",
                  "X-Goog-Api-Key": apiKey,
                  "X-Goog-FieldMask":
                     "places.id,places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.googleMapsUri,places.types",
               },
               body: JSON.stringify({
                  textQuery,
                  includedType: GOOGLE_PLACE_TYPES[category],
                  strictTypeFiltering: true,
                  rankPreference: "RELEVANCE",
                  pageSize: 10,
               }),
            },
         );
         if (!response.ok) {
            console.error("Google Places request failed: ", response.status);
            throw new Error("Google Places request failed");
         }
         return response.json();
      };
      let data;

      if (hasPreferences) {
         const personalizedResponses = await Promise.all(
            personalizedQueries.map(searchPlaces),
         );

         const seenPlaceIds = new Set();

         const places = personalizedResponses
            .flatMap((response) => response.places ?? [])
            .filter((place) => {
               if (!place.id || seenPlaceIds.has(place.id)) {
                  return false;
               }

               seenPlaceIds.add(place.id);
               return true;
            });

         data = { places };
      }

      if (!data?.places?.length) {
         data = await searchPlaces(generalQuery);
      }

      const recommendations = (data.places ?? []).flatMap((place) => {
         const { latitude, longitude } = place.location ?? {};

         if (
            !place.id ||
            !place.displayName?.text ||
            !Number.isFinite(latitude) ||
            !Number.isFinite(longitude)
         ) {
            return [];
         }

         return [
            {
               id: place.id,
               name: place.displayName.text,
               category: getPlaceCategory(place.types),
               address: place.formattedAddress ?? "",
               latitude,
               longitude,
               rating: place.rating ?? null,
               userRatingCount: place.userRatingCount ?? 0,
               googleMapsUri: place.googleMapsUri ?? null,
            },
         ];
      });
      return res.json({ recommendations });
   } catch (error) {
      // google places API limit
      if (error?.code === "GOOGLE_PLACES_DAILY_LIMIT") {
         const now = new Date();
         const tomorrow = new Date(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
         );
         const retryAfterSeconds = Math.ceil((tomorrow.getTime() - now.getTime()) / 1000);

         res.set("Retry-After", String(retryAfterSeconds));
         return res.status(429).json({
            error: "Daily recommendations limit reached",
         });
      }

      console.log("Search failed:", error);
      return res
         .status(502)
         .json({ error: "Recommendations are temporarily unavailable" });
   }
});

// ==================== SAVED SPOTS ====================

// Get the logged-in user's saved spots
app.get("/api/saved-spots", async (req, res) => {
   try {
      const userId = req.session.userId;

      if (!userId) {
         return res.status(401).json({ message: "Not authenticated" });
      }

      const spots = await prisma.savedSpot.findMany({
         where: { userId },
         orderBy: { createdAt: "desc" },
      });

      res.status(200).json(spots);
   } catch (error) {
      console.error("Error fetching saved spots:", error);
      res.status(500).json({ message: "Failed to fetch saved spots" });
   }
});

// Save a spot for the logged-in user
app.post("/api/saved-spots", async (req, res) => {
   try {
      const userId = req.session.userId;

      if (!userId) {
         return res.status(401).json({ message: "Not authenticated" });
      }

      const { placeId, name, area, category, image } = req.body;

      if (!placeId || !name) {
         return res.status(400).json({
            message: "placeId and name are required",
         });
      }

      const spot = await prisma.savedSpot.upsert({
         where: {
            userId_placeId: {
               userId,
               placeId: String(placeId),
            },
         },
         update: { name, area, category, image },
         create: {
            userId,
            placeId: String(placeId),
            name,
            area,
            category,
            image,
         },
      });

      res.status(200).json(spot);
   } catch (error) {
      console.error("Error saving spot:", error);
      res.status(500).json({ message: "Failed to save spot" });
   }
});

// Remove a saved spot
app.delete("/api/saved-spots/:placeId", async (req, res) => {
   try {
      const userId = req.session.userId;

      if (!userId) {
         return res.status(401).json({ message: "Not authenticated" });
      }

      await prisma.savedSpot.deleteMany({
         where: {
            userId,
            placeId: req.params.placeId,
         },
      });

      res.status(200).json({ message: "Spot removed from saved spots" });
   } catch (error) {
      console.error("Error removing saved spot:", error);
      res.status(500).json({ message: "Failed to remove saved spot" });
   }
});

app.listen(PORT, () => {
   console.log(`Server running on http://localhost:${PORT}`);
});
