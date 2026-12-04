/// Player-editable identity. Handles stay short and readable in the ticker;
/// avatar images are converted by the client and only validated here.
use std::io::Cursor;

use base64::Engine as _;
use base64::engine::general_purpose::STANDARD;
use image::{ImageFormat, ImageReader};
use sha2::{Digest, Sha256};

pub const MIN_NAME_LENGTH: usize = 3;
pub const MAX_NAME_LENGTH: usize = 24;

const MAX_AVATAR_BYTES: usize = 128 * 1024;
const MAX_DATA_URI_CHARS: usize = 180_000;
const AVATAR_SIZE: u32 = 256;

#[derive(Debug)]
pub struct AvatarImage {
    pub content_type: &'static str,
    pub bytes: Vec<u8>,
}

#[derive(Debug)]
pub enum AvatarChange {
    /// The mutation omitted the avatar, so the current picture stays.
    Keep,
    /// An empty string clears the custom picture.
    Clear,
    Replace(AvatarImage),
}

pub fn normalize_name(input: &str) -> Result<String, &'static str> {
    let name = input.trim();
    let length = name.chars().count();
    if !(MIN_NAME_LENGTH..=MAX_NAME_LENGTH).contains(&length) {
        return Err("A username must be 3 to 24 characters");
    }
    if !name.chars().next().is_some_and(is_edge_character)
        || !name.chars().next_back().is_some_and(is_edge_character)
    {
        return Err("A username must start and end with a letter or number");
    }
    if !name.chars().all(is_name_character) {
        return Err("Use letters, numbers, spaces, hyphens, or underscores");
    }
    Ok(name.to_string())
}

pub fn parse_avatar_change(input: Option<&str>) -> Result<AvatarChange, &'static str> {
    let Some(raw) = input.map(str::trim) else {
        return Ok(AvatarChange::Keep);
    };
    if raw.is_empty() {
        return Ok(AvatarChange::Clear);
    }
    process_avatar(raw).map(AvatarChange::Replace)
}

/// Accepts only an already-converted square image within the avatar bounds.
pub fn process_avatar(data_uri: &str) -> Result<AvatarImage, &'static str> {
    if data_uri.len() > MAX_DATA_URI_CHARS {
        return Err("That avatar is too large");
    }

    let (header, payload) = data_uri.split_once(',').ok_or("That avatar is not valid")?;
    let declared = header
        .strip_prefix("data:")
        .and_then(|header| header.strip_suffix(";base64"))
        .ok_or("That avatar is not valid")?;
    let declared = match declared {
        "image/jpg" => "image/jpeg",
        other => other,
    };
    if !matches!(declared, "image/png" | "image/jpeg" | "image/webp") {
        return Err("Use a PNG, JPG, or WEBP image");
    }

    let bytes = STANDARD
        .decode(payload)
        .map_err(|_| "That avatar is not valid")?;
    if bytes.is_empty() {
        return Err("That avatar is not valid");
    }
    if bytes.len() > MAX_AVATAR_BYTES {
        return Err("That avatar is too large");
    }

    let format = image::guess_format(&bytes).map_err(|_| "That avatar is not valid")?;
    if !matches!(
        format,
        ImageFormat::Png | ImageFormat::Jpeg | ImageFormat::WebP
    ) {
        return Err("Use a PNG, JPG, or WEBP image");
    }
    if format.to_mime_type() != declared {
        return Err("That avatar format does not match its contents");
    }

    let (width, height) = ImageReader::with_format(Cursor::new(&bytes), format)
        .into_dimensions()
        .map_err(|_| "That avatar is not valid")?;
    if width == 0 || height == 0 || width != height || width > AVATAR_SIZE {
        return Err("That avatar must be square and at most 256x256");
    }

    Ok(AvatarImage {
        content_type: format.to_mime_type(),
        bytes,
    })
}

/// Stable content address for an uploaded avatar.
pub fn avatar_id(bytes: &[u8]) -> String {
    let digest = Sha256::digest(bytes);
    digest.iter().map(|byte| format!("{byte:02x}")).collect()
}

fn is_edge_character(character: char) -> bool {
    character.is_ascii_alphanumeric()
}

fn is_name_character(character: char) -> bool {
    character.is_ascii_alphanumeric() || matches!(character, ' ' | '-' | '_')
}

#[cfg(test)]
mod tests {
    use std::io::Cursor;

    use image::codecs::png::PngEncoder;
    use image::{ExtendedColorType, ImageEncoder, Rgba, RgbaImage};

    use super::*;

    fn avatar_data_uri(width: u32, height: u32, format: ImageFormat) -> String {
        let image = RgbaImage::from_pixel(width, height, Rgba([40, 120, 200, 255]));
        let dynamic = image::DynamicImage::ImageRgba8(image);
        let mut encoded = Vec::new();
        match format {
            ImageFormat::Jpeg => image::DynamicImage::ImageRgb8(dynamic.to_rgb8())
                .write_to(&mut Cursor::new(&mut encoded), format)
                .unwrap(),
            _ => dynamic
                .write_to(&mut Cursor::new(&mut encoded), format)
                .unwrap(),
        }
        format!(
            "data:{};base64,{}",
            format.to_mime_type(),
            STANDARD.encode(encoded)
        )
    }

    fn png_data_uri(width: u32, height: u32) -> String {
        avatar_data_uri(width, height, ImageFormat::Png)
    }

    #[test]
    fn normalizes_a_custom_handle() {
        assert_eq!(normalize_name("  degen_king-42 ").unwrap(), "degen_king-42");
        assert_eq!(normalize_name("Roll Cat").unwrap(), "Roll Cat");
    }

    #[test]
    fn rejects_handles_that_break_the_ticker() {
        assert!(normalize_name("ab").is_err());
        assert!(normalize_name("_hidden").is_err());
        assert!(normalize_name("trailing-").is_err());
        assert!(normalize_name("two  spaces").is_ok());
        assert!(normalize_name("name<script>").is_err());
    }

    #[test]
    fn avatar_mutations_distinguish_keep_clear_and_replace() {
        assert!(matches!(
            parse_avatar_change(None).unwrap(),
            AvatarChange::Keep
        ));
        assert!(matches!(
            parse_avatar_change(Some("   ")).unwrap(),
            AvatarChange::Clear
        ));
        assert!(matches!(
            parse_avatar_change(Some("<svg>")).unwrap_err(),
            "That avatar is not valid"
        ));
    }

    #[test]
    fn accepts_a_bounded_square_avatar() {
        for format in [ImageFormat::Png, ImageFormat::Jpeg, ImageFormat::WebP] {
            let avatar = process_avatar(&avatar_data_uri(256, 256, format)).unwrap();
            assert_eq!(avatar.content_type, format.to_mime_type());
            assert!(avatar.bytes.len() <= MAX_AVATAR_BYTES);
            assert_eq!(avatar_id(&avatar.bytes).len(), 64);
        }
    }

    #[test]
    fn rejects_avatars_outside_the_bounds() {
        assert!(process_avatar(&png_data_uri(512, 512)).is_err());
        assert!(process_avatar(&png_data_uri(256, 128)).is_err());
    }

    #[test]
    fn rejects_oversized_payloads() {
        let mut state = 0x1234_5678_u32;
        let mut pixels = vec![0_u8; 256 * 256 * 4];
        for byte in &mut pixels {
            state ^= state << 13;
            state ^= state >> 17;
            state ^= state << 5;
            *byte = state as u8;
        }
        let image = RgbaImage::from_raw(256, 256, pixels).unwrap();
        let mut png = Vec::new();
        PngEncoder::new(&mut png)
            .write_image(image.as_raw(), 256, 256, ExtendedColorType::Rgba8)
            .unwrap();
        let data_uri = format!("data:image/png;base64,{}", STANDARD.encode(png));
        assert!(data_uri.len() > MAX_DATA_URI_CHARS);
        assert!(process_avatar(&data_uri).is_err());
    }

    #[test]
    fn rejects_mismatched_formats_and_unknown_bytes() {
        let png_data = png_data_uri(256, 256);
        let payload = png_data.split_once(',').unwrap().1;
        let mislabeled = format!("data:image/jpeg;base64,{payload}");
        assert!(process_avatar(&mislabeled).is_err());

        assert!(process_avatar("data:image/png;base64,not-base64").is_err());
        assert!(process_avatar("data:image/gif;base64,R0lGODlhAQABAAAAACw=").is_err());
    }
}
