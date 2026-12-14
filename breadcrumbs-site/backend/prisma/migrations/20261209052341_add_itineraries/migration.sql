-- CreateEnum
CREATE TYPE "ItineraryInviteStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- CreateEnum
CREATE TYPE "ItineraryMemberRole" AS ENUM ('EDITOR', 'VIEWER');

--CreateTable
CREATE TABLE IF NOT EXISTS "user_sessions" (
    "sid" VARCHAR NOT NULL,
    "sess" JSON NOT NULL,
    "expire" TIMESTAMP(6) NOT NULL,
    CONSTRAINT "user_sessions_pkey" PRIMARY KEY ("sid")
);

CREATE INDEX IF NOT EXISTS "IDX_session_expire"
ON "user_sessions"("expire");

-- CreateTable
CREATE TABLE "Itinerary" (
    "id" SERIAL NOT NULL,
    "ownerId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Itinerary_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ItineraryMember" (
    "itineraryId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "status" "ItineraryInviteStatus" NOT NULL DEFAULT 'PENDING',
    "role" "ItineraryMemberRole" NOT NULL DEFAULT 'EDITOR',
    "invitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ItineraryMember_pkey" PRIMARY KEY ("itineraryId","userId")
);

-- CreateTable
CREATE TABLE "ItineraryStop" (
    "id" SERIAL NOT NULL,
    "itineraryId" INTEGER NOT NULL,
    "placeId" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ItineraryStop_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Itinerary_ownerId_date_idx" ON "Itinerary"("ownerId", "date");

-- CreateIndex
CREATE INDEX "ItineraryMember_userId_status_idx" ON "ItineraryMember"("userId", "status");

-- CreateIndex
CREATE INDEX "ItineraryStop_itineraryId_position_idx" ON "ItineraryStop"("itineraryId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ItineraryStop_itineraryId_placeId_key" ON "ItineraryStop"("itineraryId", "placeId");

-- AddForeignKey
ALTER TABLE "Itinerary" ADD CONSTRAINT "Itinerary_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItineraryMember" ADD CONSTRAINT "ItineraryMember_itineraryId_fkey" FOREIGN KEY ("itineraryId") REFERENCES "Itinerary"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItineraryMember" ADD CONSTRAINT "ItineraryMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ItineraryStop" ADD CONSTRAINT "ItineraryStop_itineraryId_fkey" FOREIGN KEY ("itineraryId") REFERENCES "Itinerary"("id") ON DELETE CASCADE ON UPDATE CASCADE;
