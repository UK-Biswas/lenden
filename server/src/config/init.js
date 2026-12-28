import crypto from "node:crypto";
import { promisify } from "node:util";
import { ObjectId } from "mongodb";

const scryptAsync = promisify(crypto.scrypt);

export async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const key = await scryptAsync(password.normalize("NFKC"), salt, 64, {
    N: 16384,
    r: 16,
    p: 1,
    maxmem: 128 * 16384 * 16 * 2,
  });
  return `${salt}:${key.toString("hex")}`;
}

const SEED_CATEGORIES = [
  {
    name: "Electronics",
    description: "Phones, laptops, cameras, audio and smart gadgets.",
    image: "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Furniture",
    description: "Pre-owned home and office furniture in great condition.",
    image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Vehicles",
    description: "Cars, motorcycles, bicycles and vehicle parts.",
    image: "https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Books",
    description: "Textbooks, novels, academic collections and magazines.",
    image: "https://images.unsplash.com/photo-1512820790803-83ca734da794?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Fashion",
    description: "Clothing, shoes, bags, watches and accessories.",
    image: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=80",
  },
  {
    name: "Home Appliances",
    description: "Kitchen and household appliances for everyday living.",
    image: "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=900&q=80",
  },
];

async function ensureAccount(db, { userId, password, now }) {
  const existing = await db.collection("account").findOne({ userId, providerId: "credential" });
  if (existing) return;
  await db.collection("account").insertOne({
    _id: new ObjectId(),
    accountId: String(userId),
    providerId: "credential",
    userId,
    password: await hashPassword(password),
    createdAt: now,
    updatedAt: now,
  });
}

async function ensureSeedUser(db, { name, email, password, role, sellerStatus, phone, address, businessName, businessDescription }) {
  const now = new Date();
  const users = db.collection("users");
  const existing = await users.findOne({ email });
  let userId;
  if (existing) {
    userId = existing._id;
  } else {
    const result = await users.insertOne({
      _id: new ObjectId(),
      name,
      email,
      emailVerified: true,
      image: null,
      role,
      sellerStatus: sellerStatus ?? null,
      isBanned: false,
      phone: phone ?? "",
      address: address ?? "",
      profileImage: "",
      businessName: businessName ?? "",
      businessDescription: businessDescription ?? "",
      wishlist: [],
      createdAt: now,
      updatedAt: now,
    });
    userId = result.insertedId;
  }
  await ensureAccount(db, { userId, password, now });
  return userId;
}

export async function initializeDatabase(db) {
  // Indexes (idempotent)
  await Promise.all([
    db.collection("categories").createIndex({ name: 1 }, { unique: true }),
    db.collection("listings").createIndex({ status: 1, createdAt: -1 }),
    db.collection("listings").createIndex({ categoryId: 1, status: 1 }),
    db.collection("listings").createIndex({ sellerId: 1, createdAt: -1 }),
    db.collection("listings").createIndex({ title: "text", description: "text", location: "text" }),
    db.collection("orders").createIndex({ buyerId: 1, createdAt: -1 }),
    db.collection("orders").createIndex({ sellerId: 1, createdAt: -1 }),
    db.collection("orders").createIndex({ listingId: 1, paymentStatus: 1 }),
    db.collection("payments").createIndex({ transactionId: 1 }, { unique: true }),
    db.collection("payments").createIndex(
      { orderId: 1 },
      { unique: true, partialFilterExpression: { status: "paid" }, name: "one_paid_payment_per_order" }
    ),
    db.collection("reviews").createIndex({ orderId: 1 }, { unique: true }),
    db.collection("reviews").createIndex({ sellerId: 1, createdAt: -1 }),
    db.collection("sellerApplications").createIndex({ userId: 1, createdAt: -1 }),
    db.collection("sellerApplications").createIndex({ status: 1, createdAt: -1 }),
    db.collection("notifications").createIndex({ userId: 1, read: 1, createdAt: -1 }),
    db.collection("subscriptionPayments").createIndex({ sessionId: 1 }, { unique: true }),
    db.collection("subscriptionPayments").createIndex({ userId: 1, createdAt: -1 }),
  ]);

  const categories = db.collection("categories");
  for (const category of SEED_CATEGORIES) {
    await categories.updateOne(
      { name: category.name },
      { $setOnInsert: { ...category, isActive: true, createdAt: new Date() } },
      { upsert: true }
    );
  }

  const adminEmail = process.env.ADMIN_EMAIL || "admin@lenden.com";
  await ensureSeedUser(db, {
    name: "Bechedaw Admin",
    email: adminEmail,
    password: process.env.ADMIN_PASSWORD || "Admin@123",
    role: "admin",
    sellerStatus: null,
    phone: "+8801700000000",
    address: "Dhaka, Bangladesh",
  });

  await ensureSeedUser(db, {
    name: "Bechedaw Buyer",
    email: "buyer@lenden.com",
    password: process.env.BUYER_PASSWORD || "Buyer@123",
    role: "user",
    sellerStatus: null,
    phone: "+8801800000000",
    address: "Dhanmondi, Dhaka",
  });

  await ensureSeedUser(db, {
    name: "Bechedaw Seller",
    email: "seller@lenden.com",
    password: process.env.SELLER_PASSWORD || "Seller@123",
    role: "seller",
    sellerStatus: "approved",
    phone: "+8801900000000",
    address: "Gulshan, Dhaka",
    businessName: "Bechedaw Verified Store",
    businessDescription: "Trusted community seller offering quality pre-owned electronics and home essentials.",
  });
}
