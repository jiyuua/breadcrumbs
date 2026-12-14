CREATE TABLE "SavedSpot" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "placeId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "area" TEXT,
    "category" TEXT,
    "image" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedSpot_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SavedSpot_userId_placeId_key"
ON "SavedSpot"("userId", "placeId");

CREATE INDEX "SavedSpot_userId_idx"
ON "SavedSpot"("userId");

ALTER TABLE "SavedSpot"
ADD CONSTRAINT "SavedSpot_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
