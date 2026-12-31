// One login checked by one Rust library, in a new process. Prints ACCEPTED or REFUSED with the reason.
use jsonwebtoken::{decode, decode_header, jwk::JwkSet, Algorithm, DecodingKey, Validation};
use std::{collections::HashMap, env, error::Error, io::{Read, Write}, net::TcpStream};

fn setting(name: &str) -> String { env::var(name).unwrap() }

fn key_list(url: &str) -> Result<String, Box<dyn Error>> {
    let (host, path) = url.trim_start_matches("http://").split_once('/').ok_or("bad address")?;
    let mut stream = TcpStream::connect(host)?;
    write!(stream, "GET /{path} HTTP/1.0\r\nHost: {host}\r\n\r\n")?;
    let mut answer = String::new();
    stream.read_to_string(&mut answer)?;
    Ok(answer.split_once("\r\n\r\n").ok_or("bad answer")?.1.to_string())
}

fn check() -> Result<(), Box<dyn Error>> {
    let keys: JwkSet = serde_json::from_str(&key_list(&setting("JWKS_URL"))?)?;
    let name = decode_header(&setting("TOKEN"))?.kid.ok_or("no key name")?;
    let key = DecodingKey::from_jwk(keys.find(&name).ok_or("no key with this name")?)?;
    let mut rules = Validation::new(Algorithm::RS256);
    rules.set_issuer(&[setting("ISSUER")]);
    rules.set_audience(&[setting("AUDIENCE")]);
    // Off by default. START_TIME is for research/library-attacks.
    rules.validate_nbf = env::var("START_TIME").is_ok();
    decode::<HashMap<String, serde_json::Value>>(&setting("TOKEN"), &key, &rules)?;
    Ok(())
}

fn main() {
    match check() { Ok(()) => println!("ACCEPTED"), Err(error) => println!("REFUSED {error}") }
}
