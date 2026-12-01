/**
 * Public endpoints baked into the app.
 * End users never fill these in — you set them before shipping a build.
 *
 * FEEDBACK_UPLOAD_URL: POST multipart endpoint from server/feedback-api
 * UPDATE_FEED_URL: folder that hosts latest.yml + installer (+ .blockmap)
 *
 * Env overrides (useful while testing):
 *   ED_DIGEST_FEEDBACK_URL
 *   ED_DIGEST_UPDATE_URL
 */
module.exports = {
  FEEDBACK_EMAIL: 'masonhan@agent.qq.com',
  // After you deploy server/feedback-api, paste the public URL here, e.g.
  // 'https://ed-digest-feedback.onrender.com/api/feedback'
  FEEDBACK_UPLOAD_URL: process.env.ED_DIGEST_FEEDBACK_URL || '',
  // After you create OSS/COS/R2 (or any static host), paste the folder URL here, e.g.
  // 'https://your-bucket.oss-cn-hongkong.aliyuncs.com/win'
  UPDATE_FEED_URL: process.env.ED_DIGEST_UPDATE_URL || '',
};
