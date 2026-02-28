/*
  # Create Contact Table for Identity Reconciliation

  ## Overview
  Creates the Contact table and supporting structures for the Bitespeed Identity Reconciliation service.
  This table tracks customer contact information and links related contacts together.

  ## 1. New Tables
    - `Contact`
      - `id` (serial, primary key) - Unique identifier for each contact
      - `phoneNumber` (text, nullable) - Customer's phone number
      - `email` (text, nullable) - Customer's email address
      - `linkedId` (integer, nullable) - Reference to the primary contact this is linked to
      - `linkPrecedence` (enum) - Whether this is a "primary" or "secondary" contact
      - `createdAt` (timestamptz) - When the contact was created
      - `updatedAt` (timestamptz) - When the contact was last updated
      - `deletedAt` (timestamptz, nullable) - Soft delete timestamp

  ## 2. Enums
    - `LinkPrecedence` - Values: "primary", "secondary"

  ## 3. Indexes
    - Index on `email` for fast lookups
    - Index on `phoneNumber` for fast lookups
    - Index on `linkedId` for efficient join operations
    - Composite index on `email` and `phoneNumber` for combined lookups

  ## 4. Security
    - Enable RLS on Contact table
    - Add policy for authenticated users to read all contacts
    - Add policy for authenticated users to insert contacts
    - Add policy for authenticated users to update contacts

  ## Important Notes
    - At least one of email or phoneNumber must be present (enforced at application level)
    - Contacts are linked if they share either email or phoneNumber
    - The oldest contact (by createdAt) is always the primary
    - Soft deletes are used (deletedAt) rather than hard deletes
*/

-- Create enum for link precedence
CREATE TYPE "LinkPrecedence" AS ENUM ('primary', 'secondary');

-- Create Contact table
CREATE TABLE IF NOT EXISTS "Contact" (
  id SERIAL PRIMARY KEY,
  "phoneNumber" TEXT,
  email TEXT,
  "linkedId" INTEGER,
  "linkPrecedence" "LinkPrecedence" NOT NULL DEFAULT 'primary',
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "updatedAt" TIMESTAMPTZ NOT NULL DEFAULT now(),
  "deletedAt" TIMESTAMPTZ,
  CONSTRAINT "Contact_linkedId_fkey" FOREIGN KEY ("linkedId") REFERENCES "Contact"(id) ON DELETE SET NULL ON UPDATE CASCADE
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS "Contact_email_idx" ON "Contact"(email) WHERE email IS NOT NULL AND "deletedAt" IS NULL;
CREATE INDEX IF NOT EXISTS "Contact_phoneNumber_idx" ON "Contact"("phoneNumber") WHERE "phoneNumber" IS NOT NULL AND "deletedAt" IS NULL;
CREATE INDEX IF NOT EXISTS "Contact_linkedId_idx" ON "Contact"("linkedId") WHERE "linkedId" IS NOT NULL AND "deletedAt" IS NULL;
CREATE INDEX IF NOT EXISTS "Contact_email_phoneNumber_idx" ON "Contact"(email, "phoneNumber") WHERE "deletedAt" IS NULL;
CREATE INDEX IF NOT EXISTS "Contact_createdAt_idx" ON "Contact"("createdAt") WHERE "deletedAt" IS NULL;

-- Create trigger to automatically update updatedAt
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW."updatedAt" = now();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_contact_updated_at BEFORE UPDATE ON "Contact"
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Enable Row Level Security
ALTER TABLE "Contact" ENABLE ROW LEVEL SECURITY;

-- Create policies for authenticated access
CREATE POLICY "Authenticated users can read all contacts"
  ON "Contact"
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert contacts"
  ON "Contact"
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update contacts"
  ON "Contact"
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete contacts"
  ON "Contact"
  FOR DELETE
  TO authenticated
  USING (true);