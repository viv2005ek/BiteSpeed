# Bitespeed Identity Reconciliation Service

A backend service for identifying and reconciling customer identities across multiple purchases based on contact information (email and phone number).

## Features

- Identity reconciliation based on email and/or phone number
- Automatic linking of related contacts
- Primary/secondary contact hierarchy
- Contact consolidation with merge capabilities
- RESTful API with JSON responses
- PostgreSQL database with Prisma ORM
- TypeScript for type safety
- Input validation with Zod

## Tech Stack

- **Runtime**: Node.js
- **Language**: TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL (Supabase)
- **ORM**: Prisma
- **Validation**: Zod
- **Environment**: dotenv

## Prerequisites

- Node.js (v18 or higher)
- PostgreSQL database (Supabase recommended)
- npm or yarn

## Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd bitespeed-identity-reconciliation
```

2. Install dependencies:
```bash
npm install
```

3. Set up environment variables:
```bash
cp .env.example .env
```

Edit `.env` and add your database connection URL:
```
DATABASE_URL="postgresql://user:password@host:port/database"
PORT=3000
NODE_ENV=development
```

4. Generate Prisma client:
```bash
npm run prisma:generate
```

5. Push the database schema:
```bash
npm run prisma:push
```

## Running the Application

### Development mode:
```bash
npm run dev
```

### Production mode:
```bash
npm run build
npm start
```

The server will start on `http://localhost:3000` (or the PORT specified in .env)

## API Endpoints

### POST /identify

Identifies and reconciles customer contact information.

**Request Body:**
```json
{
  "email": "example@domain.com",
  "phoneNumber": "1234567890"
}
```

At least one of `email` or `phoneNumber` must be provided.

**Response:**
```json
{
  "contact": {
    "primaryContatctId": 1,
    "emails": ["primary@example.com", "secondary@example.com"],
    "phoneNumbers": ["1234567890", "0987654321"],
    "secondaryContactIds": [2, 3]
  }
}
```

### GET /health

Health check endpoint.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## Example Usage

### Creating a new contact:
```bash
curl -X POST http://localhost:3000/identify \
  -H "Content-Type: application/json" \
  -d '{"email":"lorraine@hillvalley.edu","phoneNumber":"123456"}'
```

### Linking contacts with new information:
```bash
curl -X POST http://localhost:3000/identify \
  -H "Content-Type: application/json" \
  -d '{"email":"mcfly@hillvalley.edu","phoneNumber":"123456"}'
```

### Merging separate contact chains:
```bash
curl -X POST http://localhost:3000/identify \
  -H "Content-Type: application/json" \
  -d '{"email":"george@hillvalley.edu","phoneNumber":"717171"}'
```

## Identity Reconciliation Algorithm

The service implements a sophisticated identity reconciliation algorithm with the following logic:

### 1. Contact Matching
- Finds all contacts where email OR phoneNumber matches the incoming request
- Recursively resolves all linked contacts to build complete contact chains
- Handles transitive relationships (A→B→C)

### 2. Primary Contact Selection
- The oldest contact (by `createdAt`) is always designated as primary
- Multiple primary contacts are automatically consolidated
- Newer primaries are converted to secondary and linked to the oldest primary

### 3. Contact Linking Rules
- Contacts are linked if they share either email OR phone number
- All linked contacts reference the primary contact via `linkedId`
- Primary contacts have `linkedId = null` and `linkPrecedence = "primary"`
- Secondary contacts have `linkedId = <primary_id>` and `linkPrecedence = "secondary"`

### 4. New Information Handling
- If incoming request contains new email or phone not in existing cluster:
  - Creates a new secondary contact linked to primary
  - Avoids creating duplicate contacts with identical information

### 5. Primary Consolidation
When multiple separate contact chains are discovered:
- Identifies the globally oldest primary across all chains
- Converts all other primaries to secondary
- Updates their `linkedId` to point to the oldest primary
- Updates all secondaries previously linked to converted primaries

### 6. Transaction Safety
- All database operations execute within a Prisma transaction
- Ensures data consistency during complex merge operations
- Prevents race conditions and partial updates

### Edge Cases Handled
- Both email and phoneNumber are provided (standard case)
- Only email provided (finds by email)
- Only phoneNumber provided (finds by phone)
- No matching contacts (creates new primary)
- Exact duplicate request (returns existing without creating new)
- Chained links requiring recursive resolution
- Multiple primaries requiring consolidation
- Soft-deleted contacts (ignored via `deletedAt` filter)

## Database Schema

### Contact Table

| Column | Type | Description |
|--------|------|-------------|
| id | INTEGER | Primary key, auto-increment |
| phoneNumber | TEXT | Customer phone number (nullable) |
| email | TEXT | Customer email address (nullable) |
| linkedId | INTEGER | Foreign key to primary Contact |
| linkPrecedence | ENUM | 'primary' or 'secondary' |
| createdAt | TIMESTAMP | Creation timestamp |
| updatedAt | TIMESTAMP | Last update timestamp |
| deletedAt | TIMESTAMP | Soft delete timestamp (nullable) |

**Indexes:**
- `email` (for fast email lookups)
- `phoneNumber` (for fast phone lookups)
- `linkedId` (for efficient joins)
- `(email, phoneNumber)` (for combined lookups)
- `createdAt` (for ordering)

## Project Structure

```
bitespeed-identity-reconciliation/
├── src/
│   ├── controllers/
│   │   └── identify.controller.ts    # Request handling logic
│   ├── services/
│   │   └── identity.service.ts       # Business logic
│   ├── routes/
│   │   └── identify.route.ts         # API routes
│   ├── validators/
│   │   └── identify.schema.ts        # Zod validation schemas
│   ├── utils/
│   │   └── reconciliation.ts         # Reconciliation utilities
│   ├── middleware/
│   │   └── errorHandler.ts           # Error handling middleware
│   ├── prisma/
│   │   └── client.ts                 # Prisma client instance
│   ├── app.ts                        # Express app configuration
│   └── server.ts                     # Server entry point
├── prisma/
│   └── schema.prisma                 # Database schema
├── .env                              # Environment variables
├── .env.example                      # Environment template
├── package.json                      # Dependencies
├── tsconfig.json                     # TypeScript config
└── README.md                         # Documentation
```

## Error Handling

The service includes comprehensive error handling:

- **400 Bad Request**: Invalid input (missing required fields, validation errors)
- **500 Internal Server Error**: Database errors or unexpected failures

Error responses include descriptive messages in development mode.

## Development

### Running tests:
```bash
npm test
```

### Type checking:
```bash
npx tsc --noEmit
```

### Prisma Studio (Database GUI):
```bash
npx prisma studio
```

## License

MIT
