import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import { MongoClient } from 'mongodb';

const app = express();
const port = process.env.PORT || 5000;

const mongoUri = process.env.MONGO_DB_URI;
if (!mongoUri) {
  throw new Error("MONGO_DB_URI is not set");
}

const client = new MongoClient(mongoUri);

app.use(cors());
app.use(express.json());

// MongoDB Connection
export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log('You successfully connected to MongoDB!');
    return client;
  } catch (err) {
    console.error('MongoDB connection failed:', err);
    throw err;
  }
}

// Connect to MongoDB
const connectedClient = await connectToMongoDB();
const db = connectedClient.db("car-wash-system")

const usersCollection = db.collection('users');
const carsCollection = db.collection('cars');
const ordersCollection = db.collection('orders');
const servicesCollection = db.collection('services');
const bookingCollection = db.collection('bookings');
const branchesCollection = db.collection('branches');

// const ordersHistoryCollection = db.collection('ordersHistory');
// const usersHistoryCollection = db.collection('usersHistory');



// Services API
app.get('/services', async (req, res) => {
  const result = await servicesCollection.find({}).toArray();
  res.send(result);
});



// Home Route
app.get('/', (req, res) => {
  res.send('Hello World!');
});

// Start Server
app.listen(port, () => {
  console.log(`Car wash server listening on port ${port}`);
});