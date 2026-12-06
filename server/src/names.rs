use sha2::{Digest, Sha256};

const ADJECTIVES: [&str; 32] = [
    "bold", "brave", "calm", "clever", "cosmic", "crimson", "daring", "electric", "fancy", "fuzzy",
    "gentle", "golden", "happy", "hidden", "jolly", "lucky", "mellow", "neon", "nimble", "noble",
    "rapid", "royal", "silent", "silver", "sneaky", "sunny", "swift", "tidy", "vivid", "witty",
    "zany", "zen",
];

const NOUNS: [&str; 32] = [
    "badger", "bear", "beaver", "bison", "cat", "cobra", "crab", "deer", "dingo", "eagle",
    "ferret", "fox", "gecko", "goose", "hare", "heron", "koala", "lemur", "lynx", "mole", "moose",
    "otter", "owl", "panda", "puma", "raven", "seal", "shark", "sloth", "tiger", "toad", "wolf",
];

/// Generates a random, persistent handle for a new player.
pub fn generate() -> String {
    petname::petname(2, "-")
        .map(|raw| raw.split('-').map(capitalize).collect::<Vec<_>>().join(""))
        .unwrap_or_else(|| "LuckyCat".to_string())
}

/// Stable handle for an identity that has not been persisted yet.
///
/// The client shows this name while a player is only browsing or connecting a
/// wallet. When the identity is first registered (deposit or gift claim), the
/// same deterministic name is used, so the displayed identity does not change.
pub fn for_identity(identity: &str) -> String {
    let digest = Sha256::digest(identity.as_bytes());
    let adjective = ADJECTIVES[usize::from(digest[0]) % ADJECTIVES.len()];
    let noun = NOUNS[usize::from(digest[1]) % NOUNS.len()];
    let suffix = format!("{:02X}{:02X}", digest[2], digest[3]);
    format!("{}{}{}", capitalize(adjective), capitalize(noun), suffix)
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

    #[test]
    fn identity_names_are_stable_and_short() {
        let first = for_identity("w:ExampleWalletAddress");
        let second = for_identity("w:ExampleWalletAddress");
        assert_eq!(first, second);
        assert!(!first.is_empty());
        assert!(first.chars().all(char::is_alphanumeric));
        assert!(first.len() <= 24);
        assert_ne!(first, for_identity("g:another-identity"));
    }
}
