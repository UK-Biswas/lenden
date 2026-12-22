import express from "express";
import multer from "multer";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error("Only JPG, PNG, WEBP or GIF images are allowed"));
    }
    cb(null, true);
  },
});

router.post("/image", (req, res, next) => {
  upload.single("image")(req, res, (error) => {
    if (error) {
      const message = error.code === "LIMIT_FILE_SIZE" ? "Image must be 5MB or smaller" : error.message;
      return res.status(400).json({ message });
    }
    next();
  });
}, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Image file is required" });
    const apiKey = process.env.IMGBB_API_KEY;
    if (!apiKey) {
      return res.status(503).json({ message: "Image hosting is not configured. Add IMGBB_API_KEY to the server environment." });
    }
    const form = new FormData();
    form.append("image", new Blob([req.file.buffer], { type: req.file.mimetype }), req.file.originalname || "lenden-image");
    const response = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(25000),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data?.success || !data?.data?.url) {
      return res.status(502).json({ message: data?.error?.message || "Image upload failed" });
    }
    return res.status(201).json({
      url: data.data.url,
      displayUrl: data.data.display_url || data.data.url,
      deleteUrl: data.data.delete_url || null,
    });
  } catch (error) {
    return res.status(502).json({ message: error.name === "TimeoutError" ? "Image upload timed out" : "Image upload failed" });
  }
});

export default router;
