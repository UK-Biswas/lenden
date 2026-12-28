import { ObjectId } from "mongodb";

const IMAGE_PARAMS = "auto=format&fit=crop&w=1200&q=80";

function image(id) {
  return `https://images.unsplash.com/${id}?${IMAGE_PARAMS}`;
}

function daysAgo(days, hour = 10) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, 0, 0, 0);
  return date;
}

const SEED_SELLERS = [
  {
    email: "technest@lenden.com",
    name: "Rafiq Ahmed",
    phone: "+8801711223344",
    address: "Dhanmondi, Dhaka",
    businessName: "TechNest BD",
    businessDescription:
      "Curated laptops, smartphones, audio gear and smart home devices, inspected and tested before every sale.",
  },
  {
    email: "nokshi@lenden.com",
    name: "Nusrat Jahan",
    phone: "+8801811223344",
    address: "Banani, Dhaka",
    businessName: "Nokshi Living",
    businessDescription:
      "Pre-loved designer furniture and timeless home pieces chosen for comfortable city living.",
  },
  {
    email: "booknook@lenden.com",
    name: "Tanvir Hasan",
    phone: "+8801911223344",
    address: "Mirpur, Dhaka",
    businessName: "BookNook BD",
    businessDescription:
      "Academic collections, programming guides and well-kept fiction for curious readers across Bangladesh.",
  },
];

const SEED_BUYERS = [
  {
    email: "ayesha.buyer@lenden.com",
    name: "Ayesha Rahman",
    phone: "+8801611001100",
    address: "House 18, Road 7, Dhanmondi, Dhaka 1209",
  },
  {
    email: "mahin.buyer@lenden.com",
    name: "Mahin Chowdhury",
    phone: "+8801611002200",
    address: "Flat 4B, Road 11, Banani, Dhaka 1213",
  },
  {
    email: "sadia.buyer@lenden.com",
    name: "Sadia Islam",
    phone: "+8801611003300",
    address: "House 42, Sector 7, Uttara, Dhaka 1230",
  },
  {
    email: "farhan.buyer@lenden.com",
    name: "Farhan Kabir",
    phone: "+8801611004400",
    address: "Road 3, Block C, Mirpur DOHS, Dhaka 1216",
  },
];

const ACTIVE_LISTINGS = [
  {
    key: "macbook-air-m2",
    title: "MacBook Air M2 13-inch (8GB / 256GB)",
    description:
      "Lightly used MacBook Air in midnight finish with 92% battery health, original charger and box. Ideal for students, designers and remote work with all-day battery life.",
    category: "Electronics",
    sellerEmail: "technest@lenden.com",
    condition: "like-new",
    price: 78500,
    location: "Dhanmondi, Dhaka",
    images: [image("photo-1517336714731-489689fd1ca8")],
    featured: true,
    views: 238,
    daysAgo: 2,
  },
  {
    key: "sony-wh1000xm5",
    title: "Sony WH-1000XM5 Noise Cancelling Headphones",
    description:
      "Industry-leading noise cancellation with plush earcups, 30-hour battery and complete carry case. Professionally refurbished with fresh ear pads and a 7-day checking warranty.",
    category: "Electronics",
    sellerEmail: "technest@lenden.com",
    condition: "refurbished",
    price: 24500,
    location: "Gulshan, Dhaka",
    images: [image("photo-1505740420928-5e560c06d30e")],
    featured: true,
    views: 176,
    daysAgo: 4,
  },
  {
    key: "iphone-14-pro",
    title: "iPhone 14 Pro 256GB — Deep Purple",
    description:
      "Unlocked iPhone 14 Pro with 88% battery health and always-on display. No scratches on the screen or frame; includes a premium clear case and braided USB-C cable.",
    category: "Electronics",
    sellerEmail: "technest@lenden.com",
    condition: "used",
    price: 92000,
    location: "Banani, Dhaka",
    images: [image("photo-1592750475338-74b7b21085ab")],
    featured: false,
    views: 321,
    daysAgo: 6,
  },
  {
    key: "canon-eos-r50",
    title: "Canon EOS R50 Mirrorless Camera Kit",
    description:
      "Compact mirrorless camera with 18-45mm kit lens, extra battery and 64GB memory card. Shutter count under 2,000 and perfect for travel vlogging or content creation.",
    category: "Electronics",
    sellerEmail: "technest@lenden.com",
    condition: "like-new",
    price: 68000,
    location: "Uttara, Dhaka",
    images: [image("photo-1516035069371-29a1b244cc32")],
    featured: false,
    views: 142,
    daysAgo: 7,
  },
  {
    key: "scandinavian-sofa",
    title: "Scandinavian 3-Seater Fabric Sofa",
    description:
      "Soft grey linen-blend sofa with solid beech wood legs and removable washable covers. Deep comfortable seating with no stains, sagging or pet damage.",
    category: "Furniture",
    sellerEmail: "nokshi@lenden.com",
    condition: "used",
    price: 28500,
    location: "Banani, Dhaka",
    images: [image("photo-1555041469-a586c61ea9bc")],
    featured: true,
    views: 205,
    daysAgo: 3,
  },
  {
    key: "ergonomic-office-chair",
    title: "Ergonomic Mesh Office Chair with Lumbar Support",
    description:
      "Breathable mesh task chair with adjustable armrests, recline lock and smooth-rolling casters. A quiet, sturdy upgrade for long work-from-home days.",
    category: "Furniture",
    sellerEmail: "nokshi@lenden.com",
    condition: "like-new",
    price: 11500,
    location: "Mohakhali, Dhaka",
    images: [image("photo-1580480055273-228ff5388ef8")],
    featured: false,
    views: 97,
    daysAgo: 5,
  },
  {
    key: "oak-coffee-table",
    title: "Solid Oak Coffee Table with Hidden Storage",
    description:
      "Hand-finished solid oak coffee table with a lift-up top and handy lower shelf for magazines or remotes. Minor surface wear consistent with gentle household use.",
    category: "Furniture",
    sellerEmail: "nokshi@lenden.com",
    condition: "used",
    price: 9800,
    location: "Dhanmondi, Dhaka",
    images: [image("photo-1532372320572-cda25653a26d")],
    featured: false,
    views: 68,
    daysAgo: 9,
  },
  {
    key: "giant-escape-bike",
    title: "Giant Escape 3 City Bicycle",
    description:
      "Lightweight aluminium frame with 21-speed shifting, puncture-resistant tyres and rear rack. Recently serviced with new brake pads and tuned gears.",
    category: "Vehicles",
    sellerEmail: "seller@lenden.com",
    condition: "used",
    price: 21000,
    location: "Gulshan, Dhaka",
    images: [image("photo-1485965120184-e220f721d03e")],
    featured: true,
    views: 188,
    daysAgo: 1,
  },
  {
    key: "honda-hornet-160r",
    title: "Honda CB Hornet 160R (2019)",
    description:
      "Well-maintained single-owner motorcycle with 18,400 km on the odometer, complete registration papers and two original keys. New tyres fitted last month.",
    category: "Vehicles",
    sellerEmail: "seller@lenden.com",
    condition: "used",
    price: 138000,
    location: "Mirpur, Dhaka",
    images: [image("photo-1558981806-ec527fa84c39")],
    featured: false,
    views: 264,
    daysAgo: 10,
  },
  {
    key: "clean-code-js-books",
    title: "Clean Code & JavaScript Textbook Bundle",
    description:
      "Four-book bundle including Clean Code, Eloquent JavaScript and two modern frontend guides. Crisp pages with only light highlighting in two chapters.",
    category: "Books",
    sellerEmail: "booknook@lenden.com",
    condition: "like-new",
    price: 2400,
    location: "Dhanmondi, Dhaka",
    images: [image("photo-1512820790803-83ca734da794")],
    featured: false,
    views: 84,
    daysAgo: 3,
  },
  {
    key: "hsc-physics-math-books",
    title: "HSC Physics & Higher Math Complete Set",
    description:
      "Complete note and exercise collection for HSC science students, neatly covered and organised by chapter. Includes formula sheets and previous question papers.",
    category: "Books",
    sellerEmail: "booknook@lenden.com",
    condition: "used",
    price: 1850,
    location: "Mirpur, Dhaka",
    images: [image("photo-1495446815901-a7297e633e8d")],
    featured: false,
    views: 59,
    daysAgo: 8,
  },
  {
    key: "leather-weekender-bag",
    title: "Full-Grain Leather Weekender Bag",
    description:
      "Handcrafted dark tan travel duffel with brass hardware, padded shoulder strap and spacious interior. Gently used on two trips with a beautiful natural patina.",
    category: "Fashion",
    sellerEmail: "seller@lenden.com",
    condition: "like-new",
    price: 6900,
    location: "Gulshan, Dhaka",
    images: [image("photo-1553062407-98eeb64c6a62")],
    featured: false,
    views: 111,
    daysAgo: 6,
  },
  {
    key: "classic-denim-jacket",
    title: "Classic Denim Jacket — Size L",
    description:
      "Timeless medium-wash denim jacket with brass buttons and two chest pockets. Clean, faded look with no rips or missing hardware, ready for layering.",
    category: "Fashion",
    sellerEmail: "nokshi@lenden.com",
    condition: "used",
    price: 2200,
    location: "Banani, Dhaka",
    images: [image("photo-1551028719-00167b16eac5")],
    featured: false,
    views: 73,
    daysAgo: 11,
  },
  {
    key: "smart-air-purifier",
    title: "Xiaomi Smart Air Purifier 4 Lite",
    description:
      "Wi-Fi connected air purifier with HEPA filter, quiet night mode and real-time air quality display. Comes with a spare filter sealed in its original packaging.",
    category: "Home Appliances",
    sellerEmail: "technest@lenden.com",
    condition: "like-new",
    price: 17500,
    location: "Uttara, Dhaka",
    images: [image("photo-1585771724684-38269d6639fd")],
    featured: false,
    views: 126,
    daysAgo: 7,
  },
  {
    key: "espresso-machine",
    title: "DeLonghi Compact Espresso Machine",
    description:
      "15-bar pump espresso maker with milk frother and removable water tank. Descaled and tested, with a small cosmetic mark on the side that does not affect brewing.",
    category: "Home Appliances",
    sellerEmail: "seller@lenden.com",
    condition: "refurbished",
    price: 16500,
    location: "Gulshan, Dhaka",
    images: [image("photo-1495474472287-4d71bcdd2085")],
    featured: false,
    views: 94,
    daysAgo: 12,
  },
];

const PENDING_LISTINGS = [
  {
    key: "vintage-film-camera",
    title: "Olympus OM-10 35mm Film Camera",
    description:
      "Classic 35mm film camera with 50mm f/1.8 lens, freshly cleaned viewfinder and new light seals. Awaiting admin review before going live.",
    category: "Electronics",
    sellerEmail: "seller@lenden.com",
    condition: "used",
    price: 12500,
    location: "Gulshan, Dhaka",
    images: [image("photo-1516035069371-29a1b244cc32")],
    daysAgo: 1,
  },
  {
    key: "handwoven-jute-rug",
    title: "Handwoven Jute Area Rug (5 x 7 ft)",
    description:
      "Natural fibre rug woven by local artisans with a subtle geometric border. Pending admin approval before it appears in the home and living collection.",
    category: "Furniture",
    sellerEmail: "nokshi@lenden.com",
    condition: "new",
    price: 5400,
    location: "Banani, Dhaka",
    images: [image("photo-1600166898405-da9535204843")],
    daysAgo: 1,
  },
];

const SOLD_STORIES = [
  {
    key: "ipad-air-5",
    title: "iPad Air 5 (64GB, Wi-Fi)",
    description: "Sold through Bechedaw with secure Stripe checkout and tracked delivery across Dhaka.",
    category: "Electronics",
    sellerEmail: "technest@lenden.com",
    condition: "like-new",
    price: 54000,
    location: "Dhanmondi, Dhaka",
    images: [image("photo-1544244015-0df4b3ffc6b0")],
    buyerEmail: "ayesha.buyer@lenden.com",
    rating: 5,
    comment:
      "The iPad arrived exactly as described and the seller answered every question quickly. Paying through Bechedaw checkout felt safe from start to finish.",
    daysAgo: 9,
    views: 412,
  },
  {
    key: "dining-table-set",
    title: "Oak Dining Table with Four Chairs",
    description: "A gently used dining set delivered to a verified buyer in Banani.",
    category: "Furniture",
    sellerEmail: "nokshi@lenden.com",
    condition: "used",
    price: 32000,
    location: "Banani, Dhaka",
    images: [image("photo-1617806118233-18e1de247200")],
    buyerEmail: "mahin.buyer@lenden.com",
    rating: 5,
    comment:
      "Beautiful table, careful delivery and very clear communication. The order tracking updates made it easy to plan the handover at home.",
    daysAgo: 12,
    views: 287,
  },
  {
    key: "trek-fx2-bicycle",
    title: "Trek FX 2 Disc Hybrid Bicycle",
    description: "Serviced hybrid bike sold and delivered to a buyer in Uttara.",
    category: "Vehicles",
    sellerEmail: "seller@lenden.com",
    condition: "used",
    price: 27500,
    location: "Gulshan, Dhaka",
    images: [image("photo-1485965120184-e220f721d03e")],
    buyerEmail: "sadia.buyer@lenden.com",
    rating: 4,
    comment:
      "The bike was in good condition and matched the listing photos. Delivery took a day longer than expected, but the seller kept me updated throughout.",
    daysAgo: 15,
    views: 196,
  },
  {
    key: "cambridge-ielts-set",
    title: "Cambridge IELTS 1-17 Book Set",
    description: "Complete IELTS preparation set sold to a buyer in Mirpur.",
    category: "Books",
    sellerEmail: "booknook@lenden.com",
    condition: "like-new",
    price: 3900,
    location: "Mirpur, Dhaka",
    images: [image("photo-1512820790803-83ca734da794")],
    buyerEmail: "farhan.buyer@lenden.com",
    rating: 5,
    comment:
      "Books were neatly packed and looked almost new. Bechedaw's review prompt came only after delivery, which makes the feedback here feel genuinely useful.",
    daysAgo: 18,
    views: 154,
  },
];

async function ensureProfileUser(db, base, extra = {}) {
  const users = db.collection("users");
  const existing = await users.findOne({ email: base.email });
  if (existing) return existing;
  const now = new Date();
  const doc = {
    _id: new ObjectId(),
    name: base.name,
    email: base.email,
    emailVerified: true,
    image: null,
    role: "user",
    sellerStatus: null,
    isBanned: false,
    phone: base.phone || "",
    address: base.address || "",
    profileImage: "",
    businessName: "",
    businessDescription: "",
    wishlist: [],
    isSeeded: true,
    createdAt: now,
    updatedAt: now,
    ...extra,
  };
  const result = await users.insertOne(doc);
  return { ...doc, _id: result.insertedId };
}

async function ensureListing(db, context, listing, status) {
  const listings = db.collection("listings");
  const seedKey = `marketplace-listing-${listing.key}`;
  const existing = await listings.findOne({ seedKey });
  if (existing) return existing;

  const seller = context.sellers.get(listing.sellerEmail);
  const category = context.categories.get(listing.category);
  if (!seller || !category) {
    throw new Error(`Seed listing "${listing.key}" is missing its seller or category`);
  }

  const createdAt = daysAgo(listing.daysAgo, 11);
  const doc = {
    _id: new ObjectId(),
    seedKey,
    title: listing.title,
    description: listing.description,
    categoryId: category._id,
    condition: listing.condition,
    price: listing.price,
    location: listing.location,
    images: listing.images,
    sellerId: seller._id,
    status,
    isFeatured: status === "approved" ? Boolean(listing.featured) : false,
    views: listing.views || 0,
    isSeeded: true,
    createdAt,
    updatedAt: createdAt,
  };
  await listings.insertOne(doc);
  return doc;
}

async function ensureSoldStory(db, context, story) {
  const listing = await ensureListing(db, context, story, "sold");
  const buyer = context.buyers.get(story.buyerEmail);
  const seller = context.sellers.get(story.sellerEmail);
  if (!buyer || !seller) {
    throw new Error(`Seed story "${story.key}" is missing its buyer or seller`);
  }

  const orders = db.collection("orders");
  const orderKey = `marketplace-order-${story.key}`;
  let order = await orders.findOne({ seedKey: orderKey });
  const deliveredAt = daysAgo(story.daysAgo, 16);

  if (!order) {
    const placedAt = daysAgo(story.daysAgo + 4, 10);
    const confirmedAt = daysAgo(story.daysAgo + 3, 12);
    const shippedAt = daysAgo(story.daysAgo + 2, 9);
    const doc = {
      _id: new ObjectId(),
      seedKey: orderKey,
      buyerId: buyer._id,
      sellerId: seller._id,
      listingId: listing._id,
      amount: story.price,
      status: "delivered",
      paymentStatus: "paid",
      shippingAddress: buyer.address,
      snapshot: {
        title: story.title,
        images: story.images,
        price: story.price,
        condition: story.condition,
        location: story.location,
      },
      timeline: [
        { status: "pending", note: "Order placed. Complete payment to confirm.", at: placedAt },
        { status: "confirmed", note: "Payment verified by backend", at: confirmedAt },
        { status: "shipped", note: "Seller has shipped the item", at: shippedAt },
        { status: "delivered", note: "Buyer confirmed delivery", at: deliveredAt },
      ],
      isSeeded: true,
      createdAt: placedAt,
      updatedAt: deliveredAt,
    };
    await orders.insertOne(doc);
    order = doc;
  }

  const payments = db.collection("payments");
  const transactionId = `SEED-TXN-${story.key.toUpperCase()}`;
  const existingPayment = await payments.findOne({ orderId: order._id });
  if (!existingPayment) {
    await payments.insertOne({
      _id: new ObjectId(),
      orderId: order._id,
      transactionId,
      amount: story.price,
      method: "stripe",
      status: "paid",
      gatewayResponse: {
        seeded: true,
        paymentStatus: "paid",
        sessionId: `seed_checkout_${story.key}`,
      },
      isSeeded: true,
      createdAt: daysAgo(story.daysAgo + 3, 12),
      updatedAt: daysAgo(story.daysAgo + 3, 12),
    });
  }

  const reviews = db.collection("reviews");
  const existingReview = await reviews.findOne({ orderId: order._id });
  if (!existingReview) {
    await reviews.insertOne({
      _id: new ObjectId(),
      orderId: order._id,
      reviewerId: buyer._id,
      sellerId: seller._id,
      listingId: listing._id,
      rating: story.rating,
      comment: story.comment,
      isSeeded: true,
      createdAt: daysAgo(story.daysAgo, 18),
    });
  }
}

/**
 * Adds realistic marketplace records for a populated homepage and dashboards.
 * Every record is keyed, so running the seed multiple times never duplicates data
 * and never overwrites edits made by users or administrators.
 */
export async function seedMarketplaceData(db) {
  const categories = db.collection("categories");
  const categoryMap = new Map();
  const allCategories = await categories.find({ isActive: true }).toArray();
  for (const category of allCategories) categoryMap.set(category.name, category);

  const sellers = new Map();
  const existingSeller = await db.collection("users").findOne({ email: "seller@lenden.com" });
  if (existingSeller) sellers.set("seller@lenden.com", existingSeller);

  for (const seller of SEED_SELLERS) {
    const doc = await ensureProfileUser(
      db,
      seller,
      {
        role: "seller",
        sellerStatus: "approved",
        businessName: seller.businessName,
        businessDescription: seller.businessDescription,
      }
    );
    sellers.set(seller.email, doc);
  }

  const buyers = new Map();
  for (const buyer of SEED_BUYERS) {
    const doc = await ensureProfileUser(db, buyer);
    buyers.set(buyer.email, doc);
  }

  const context = { categories: categoryMap, sellers, buyers };

  for (const listing of ACTIVE_LISTINGS) {
    await ensureListing(db, context, listing, "approved");
  }
  for (const listing of PENDING_LISTINGS) {
    await ensureListing(db, context, listing, "pending");
  }
  for (const story of SOLD_STORIES) {
    await ensureSoldStory(db, context, story);
  }

  return {
    sellers: SEED_SELLERS.length,
    buyers: SEED_BUYERS.length,
    listings: ACTIVE_LISTINGS.length + PENDING_LISTINGS.length + SOLD_STORIES.length,
    stories: SOLD_STORIES.length,
  };
}
