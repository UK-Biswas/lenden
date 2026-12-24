import express from "express";
import multer from "multer";

const router = express.Router();

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowed.includes(file.mimetype)) {
      return cb(new Error("Only JPG, PNG, WEBP or GIF images are allowed"));
    }
    cb(null, true);
  },
});

function hasValidImageSignature(buffer) {
  if (!buffer || buffer.length < 12) return false;
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  const isGif =
    buffer.subarray(0, 6).toString("ascii") === "GIF87a" ||
    buffer.subarray(0, 6).toString("ascii") === "GIF89a";
  const isWebp =
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP";
  return isJpeg || isPng || isGif || isWebp;
}

router.post(
  "/image",
  (req, res, next) => {
    upload.single("image")(req, res, (error) => {
      if (error) {
        const message =
          error.code === "LIMIT_FILE_SIZE"
            ? "Image must be 5MB or smaller"
            : error.message || "Invalid image upload";
        return res.status(400).json({ message });
      }
      next();
    });
  },
  async (req, res) => {
    try {
      if (!req.file) return res.status(400).json({ message: "Image file is required" });
      if (!hasValidImageSignature(req.file.buffer)) {
        return res.status(400).json({ message: "Uploaded file is not a valid image" });
      }

      const apiKey = process.env.IMGBB_API_KEY?.trim();
      if (!apiKey) {
        return res.status(503).json({
          message: "Image hosting is not configured. Contact the site administrator.",
        });
      }

      const form = new FormData();
      form.append(
        "image",
        new Blob([req.file.buffer], { type: req.file.mimetype }),
        req.file.originalname || "lenden-image"
      );
      const response = await fetch(
        `https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          body: form,
          signal: AbortSignal.timeout(25000),
        }
      );
      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.success || !data?.data?.url) {
        console.error(
          "ImgBB upload failed:",
          response.status,
          data?.error?.message || "unexpected response"
        );
        return res.status(502).json({ message: "Image upload failed. Please try again." });
      }

      return res.status(201).json({
        url: data.data.url,
        displayUrl: data.data.display_url || data.data.url,
      });
    } catch (error) {
      console.error("ImgBB upload error:", error?.name || "unknown error");
      const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
      return res
        .status(502)
        .json({ message: timedOut ? "Image upload timed out" : "Image upload failed. Please try again." });
    }
  }
);

export default router;
