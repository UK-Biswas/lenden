import { ObjectId } from "mongodb";
import { getDB } from "../../config/db.js";
import { sellerVisibilityStages } from "../listing/model.js";

export async function getAdminStats() {
  const db = getDB();
  const [usersFacet] = await db
    .collection("users")
    .aggregate([
      {
        $facet: {
          totalAccounts: [{ $count: "count" }],
          byRole: [{ $group: { _id: "$role", count: { $sum: 1 } } }],
          sellerStatuses: [
            { $match: { role: "seller" } },
            { $group: { _id: "$sellerStatus", count: { $sum: 1 } } },
          ],
          banned: [{ $match: { isBanned: true } }, { $count: "count" }],
        },
      },
    ])
    .toArray();

  const [listingsFacet] = await db
    .collection("listings")
    .aggregate([
      {
        $facet: {
          total: [{ $count: "count" }],
          activeVisible: [
            {
              $match: {
                status: { $in: ["approved", "active"] },
                isActive: { $ne: false },
              },
            },
            ...sellerVisibilityStages(),
            { $count: "count" },
          ],
          byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
          featured: [
            {
              $match: {
                isFeatured: true,
                status: { $in: ["approved", "active"] },
                isActive: { $ne: false },
              },
            },
            { $count: "count" },
          ],
          popularCategories: [
            {
              $group: {
                _id: "$categoryId",
                listingCount: { $sum: 1 },
                approvedCount: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $in: ["$status", ["approved", "active"]] },
                          { $ne: ["$isActive", false] },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
            { $lookup: { from: "categories", localField: "_id", foreignField: "_id", as: "category" } },
            { $unwind: { path: "$category", preserveNullAndEmptyArrays: true } },
            {
              $project: {
                _id: 0,
                categoryId: "$_id",
                name: { $ifNull: ["$category.name", "Uncategorized"] },
                listingCount: 1,
                approvedCount: 1,
              },
            },
            { $sort: { listingCount: -1 } },
            { $limit: 6 },
          ],
          monthlyListings: [
            {
              $group: {
                _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
                listings: { $sum: 1 },
              },
            },
            { $project: { _id: 0, month: "$_id", listings: 1 } },
            { $sort: { month: -1 } },
            { $limit: 12 },
            { $sort: { month: 1 } },
          ],
        },
      },
    ])
    .toArray();

  const [ordersFacet] = await db
    .collection("orders")
    .aggregate([
      {
        $facet: {
          total: [{ $count: "count" }],
          byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
          byPaymentStatus: [{ $group: { _id: "$paymentStatus", count: { $sum: 1 } } }],
          revenue: [
            { $match: { paymentStatus: "paid" } },
            { $group: { _id: null, totalRevenue: { $sum: "$amount" } } },
          ],
          monthlyOrders: [
            {
              $group: {
                _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
                orders: { $sum: 1 },
                revenue: {
                  $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$amount", 0] },
                },
              },
            },
            { $project: { _id: 0, month: "$_id", orders: 1, revenue: 1 } },
            { $sort: { month: -1 } },
            { $limit: 12 },
            { $sort: { month: 1 } },
          ],
        },
      },
    ])
    .toArray();

  const [applicationsFacet] = await db
    .collection("sellerApplications")
    .aggregate([
      {
        $facet: {
          byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
          monthlyTrend: [
            {
              $group: {
                _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
                applications: { $sum: 1 },
                approved: { $sum: { $cond: [{ $eq: ["$status", "approved"] }, 1, 0] } },
                rejected: { $sum: { $cond: [{ $eq: ["$status", "rejected"] }, 1, 0] } },
              },
            },
            { $project: { _id: 0, month: "$_id", applications: 1, approved: 1, rejected: 1 } },
            { $sort: { month: -1 } },
            { $limit: 12 },
            { $sort: { month: 1 } },
          ],
        },
      },
    ])
    .toArray();

  const [transactionFacet] = await db
    .collection("payments")
    .aggregate([
      {
        $facet: {
          total: [{ $count: "count" }],
          paidVolume: [
            { $match: { status: "paid" } },
            { $group: { _id: null, amount: { $sum: "$amount" } } },
          ],
          byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
        },
      },
    ])
    .toArray();

  const roleCounts = Object.fromEntries((usersFacet?.byRole || []).map((x) => [x._id, x.count]));
  const sellerStatusCounts = Object.fromEntries(
    (usersFacet?.sellerStatuses || []).map((x) => [x._id || "none", x.count])
  );
  const listingStatus = Object.fromEntries((listingsFacet?.byStatus || []).map((x) => [x._id, x.count]));
  const orderStatus = Object.fromEntries((ordersFacet?.byStatus || []).map((x) => [x._id, x.count]));
  const appStatus = Object.fromEntries((applicationsFacet?.byStatus || []).map((x) => [x._id, x.count]));

  return {
    totals: {
      totalAccounts: usersFacet?.totalAccounts?.[0]?.count || 0,
      totalUsers: roleCounts.user || 0,
      totalSellers: (sellerStatusCounts.pending || 0) + (sellerStatusCounts.approved || 0),
      pendingSellers: sellerStatusCounts.pending || 0,
      approvedSellers: sellerStatusCounts.approved || 0,
      bannedUsers: usersFacet?.banned?.[0]?.count || 0,
      totalListings: listingsFacet?.total?.[0]?.count || 0,
      activeListings: listingsFacet?.activeVisible?.[0]?.count || 0,
      pendingListings: listingStatus.pending || 0,
      soldListings: listingStatus.sold || 0,
      totalOrders: ordersFacet?.total?.[0]?.count || 0,
      totalRevenue: ordersFacet?.revenue?.[0]?.totalRevenue || 0,
      paidTransactionsVolume: transactionFacet?.paidVolume?.[0]?.amount || 0,
      transactions: transactionFacet?.total?.[0]?.count || 0,
      pendingApplications: appStatus.pending || 0,
    },
    usersByRole: roleCounts,
    sellerStatuses: sellerStatusCounts,
    listingsByStatus: listingStatus,
    ordersByStatus: orderStatus,
    applicationsByStatus: appStatus,
    popularCategories: listingsFacet?.popularCategories || [],
    monthlyListings: listingsFacet?.monthlyListings || [],
    monthlyOrders: ordersFacet?.monthlyOrders || [],
    monthlyApplications: applicationsFacet?.monthlyTrend || [],
  };
}

export async function getSellerStats(sellerId) {
  const sid = new ObjectId(sellerId);
  const db = getDB();
  const [listingFacet] = await db
    .collection("listings")
    .aggregate([
      { $match: { sellerId: sid } },
      {
        $facet: {
          total: [{ $count: "count" }],
          activeVisible: [
            {
              $match: {
                status: { $in: ["approved", "active"] },
                isActive: { $ne: false },
              },
            },
            ...sellerVisibilityStages(),
            { $count: "count" },
          ],
          byStatus: [{ $group: { _id: "$status", count: { $sum: 1 }, views: { $sum: "$views" } } }],
          totalViews: [{ $group: { _id: null, views: { $sum: "$views" } } }],
        },
      },
    ])
    .toArray();

  const [orderFacet] = await db
    .collection("orders")
    .aggregate([
      { $match: { sellerId: sid } },
      {
        $facet: {
          total: [{ $count: "count" }],
          summary: [
            {
              $group: {
                _id: null,
                revenue: {
                  $sum: { $cond: [{ $eq: ["$paymentStatus", "paid"] }, "$amount", 0] },
                },
                pendingShipments: {
                  $sum: {
                    $cond: [
                      {
                        $and: [
                          { $in: ["$status", ["pending", "confirmed", "shipped"]] },
                          {
                            $or: [
                              { $eq: ["$paymentStatus", "paid"] },
                              { $eq: ["$paymentMethod", "cod"] },
                            ],
                          },
                        ],
                      },
                      1,
                      0,
                    ],
                  },
                },
              },
            },
          ],
          byStatus: [{ $group: { _id: "$status", count: { $sum: 1 } } }],
          monthlyRevenue: [
            { $match: { paymentStatus: "paid" } },
            {
              $group: {
                _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
                revenue: { $sum: "$amount" },
                orders: { $sum: 1 },
              },
            },
            { $project: { _id: 0, month: "$_id", revenue: 1, orders: 1 } },
            { $sort: { month: -1 } },
            { $limit: 12 },
            { $sort: { month: 1 } },
          ],
          monthlyOrders: [
            {
              $group: {
                _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
                orders: { $sum: 1 },
              },
            },
            { $project: { _id: 0, month: "$_id", orders: 1 } },
            { $sort: { month: -1 } },
            { $limit: 12 },
            { $sort: { month: 1 } },
          ],
          recentOrders: [
            { $sort: { createdAt: -1 } },
            { $limit: 5 },
            {
              $lookup: { from: "users", localField: "buyerId", foreignField: "_id", as: "buyerDoc" },
            },
            { $unwind: { path: "$buyerDoc", preserveNullAndEmptyArrays: true } },
            {
              $project: {
                amount: 1,
                status: 1,
                paymentStatus: 1,
                createdAt: 1,
                snapshot: 1,
                buyer: { name: "$buyerDoc.name", email: "$buyerDoc.email" },
              },
            },
          ],
        },
      },
    ])
    .toArray();

  const [reviewStats] = await db
    .collection("reviews")
    .aggregate([
      { $match: { sellerId: sid } },
      {
        $group: {
          _id: null,
          avgRating: { $avg: "$rating" },
          totalReviews: { $sum: 1 },
        },
      },
    ])
    .toArray();

  const listingStatus = Object.fromEntries((listingFacet?.byStatus || []).map((x) => [x._id, x.count]));
  const orderStatus = Object.fromEntries((orderFacet?.byStatus || []).map((x) => [x._id, x.count]));
  return {
    totalListings: listingFacet?.total?.[0]?.count || 0,
    activeListings: listingFacet?.activeVisible?.[0]?.count || 0,
    pendingListings: listingStatus.pending || 0,
    soldListings: listingStatus.sold || 0,
    totalViews: listingFacet?.totalViews?.[0]?.views || 0,
    listingsByStatus: listingStatus,
    totalOrders: orderFacet?.total?.[0]?.count || 0,
    totalRevenue: orderFacet?.summary?.[0]?.revenue || 0,
    pendingShipments: orderFacet?.summary?.[0]?.pendingShipments || 0,
    ordersByStatus: orderStatus,
    monthlyRevenue: orderFacet?.monthlyRevenue || [],
    monthlyOrders: orderFacet?.monthlyOrders || [],
    recentOrders: orderFacet?.recentOrders || [],
    avgRating: reviewStats?.avgRating || 0,
    totalReviews: reviewStats?.totalReviews || 0,
  };
}

export async function getPublicStats() {
  const db = getDB();
  const [listingRows, sellerCount, categoryCount, reviewResult, deliveredCount] = await Promise.all([
    db
      .collection("listings")
      .aggregate([
        {
          $match: {
            status: { $in: ["approved", "active"] },
            isActive: { $ne: false },
          },
        },
        ...sellerVisibilityStages(),
        { $count: "count" },
      ])
      .toArray(),
    db.collection("users").countDocuments({ role: "seller", sellerStatus: "approved", isBanned: { $ne: true } }),
    db.collection("categories").countDocuments({ isActive: true }),
    db
      .collection("reviews")
      .aggregate([
        ...sellerVisibilityStages(),
        { $group: { _id: null, count: { $sum: 1 }, avg: { $avg: "$rating" } } },
      ])
      .toArray(),
    db.collection("orders").countDocuments({ status: "delivered" }),
  ]);
  return {
    activeListings: listingRows[0]?.count || 0,
    verifiedSellers: sellerCount,
    categories: categoryCount,
    reviews: reviewResult[0]?.count || 0,
    avgRating: reviewResult[0]?.avg || 0,
    completedOrders: deliveredCount,
  };
}
