/// Generates a persistent gfycat-style handle, e.g. `NobleOtter`.
///
/// `petname` supplies an adjective and an animal noun; joining them as
/// PascalCase words matches the two-word handles shown throughout the game.
pub fn generate() -> String {
    petname::petname(2, "-")
        .map(|raw| raw.split('-').map(capitalize).collect::<Vec<_>>().join(""))
        .unwrap_or_else(|| "LuckyCat".to_string())
}

fn capitalize(word: &str) -> String {
    let mut chars = word.chars();
    match chars.next() {
        Some(first) => first.to_uppercase().chain(chars).collect(),
        None => String::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn handles_are_pascal_case_words() {
        for _ in 0..100 {
            let name = generate();
            assert!(name.chars().next().is_some_and(char::is_uppercase));
            assert!(name.chars().all(char::is_alphanumeric));
            assert!((3..=48).contains(&name.len()));
        }
    }

    #[test]
    fn capitalizes_each_word() {
        assert_eq!(capitalize("otter"), "Otter");
        assert_eq!(capitalize(""), "");
    }
}
