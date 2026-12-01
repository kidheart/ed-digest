pub const FEEDBACK_EMAIL: &str = "masonhan@agent.qq.com";

pub fn feedback_upload_url() -> String {
    std::env::var("ED_DIGEST_FEEDBACK_URL").unwrap_or_default()
}

pub fn update_feed_url() -> String {
    std::env::var("ED_DIGEST_UPDATE_URL").unwrap_or_default()
}
