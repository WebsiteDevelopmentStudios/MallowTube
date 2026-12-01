use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use rand::{distributions::Alphanumeric, Rng};
use reqwest::blocking::Client;
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{
    io::{Read, Write},
    net::{TcpListener, TcpStream},
    process::Command,
    sync::{Mutex, OnceLock},
    thread,
    time::{Duration, Instant},
};
use url::Url;

const GOOGLE_CLIENT_ID: &str = "122289896698-kepgu79llpk87qukhqd4dsninhcehsm0.apps.googleusercontent.com";
const GOOGLE_CLIENT_SECRET: &str = match option_env!("GOOGLE_CLIENT_SECRET") {
    Some(secret) => secret,
    None => "",
};
static ACCESS_TOKEN: OnceLock<Mutex<Option<String>>> = OnceLock::new();

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct GoogleProfile {
    name: String,
    email: String,
    picture: String,
    signed_in: bool,
}

fn token_store() -> &'static Mutex<Option<String>> {
    ACCESS_TOKEN.get_or_init(|| Mutex::new(None))
}

fn random_string(length: usize) -> String {
    rand::thread_rng()
        .sample_iter(&Alphanumeric)
        .take(length)
        .map(char::from)
        .collect()
}

fn open_browser(url: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        // Do not pass OAuth URLs through cmd.exe: its shell treats '&' in
        // query strings as command separators and truncates the URL.
        Command::new("rundll32.exe")
            .args(["url.dll,FileProtocolHandler", url])
            .spawn()
            .map_err(|e| format!("Could not open your browser: {e}"))?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open").arg(url).spawn()
            .map_err(|e| format!("Could not open your browser: {e}"))?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open").arg(url).spawn()
            .map_err(|e| format!("Could not open your browser: {e}"))?;
    }
    Ok(())
}

fn respond_to_browser(stream: &mut TcpStream, success: bool) {
    let (title, message) = if success {
        ("Google sign-in complete", "You can close this tab and return to MallowTube.")
    } else {
        ("Sign-in could not be completed", "Return to MallowTube and try again.")
    };
    let body = format!("<!doctype html><html><head><meta charset=\"utf-8\"><title>{title}</title><style>body{{font:16px system-ui;background:#10070d;color:#fff;display:grid;place-items:center;height:90vh}}main{{background:#210b14;border:1px solid #8c2144;border-radius:16px;padding:36px;text-align:center}}h1{{color:#ff5278}}</style></head><body><main><h1>{title}</h1><p>{message}</p></main></body></html>");
    let response = format!("HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}", body.len(), body);
    let _ = stream.write_all(response.as_bytes());
}

fn callback_code(listener: TcpListener, expected_state: &str) -> Result<String, String> {
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let deadline = Instant::now() + Duration::from_secs(180);
    loop {
        if Instant::now() > deadline {
            return Err("Google sign-in timed out. Please try again.".into());
        }
        match listener.accept() {
            Ok((mut stream, _)) => {
                let mut buffer = [0u8; 8192];
                let size = stream.read(&mut buffer).map_err(|e| e.to_string())?;
                let request = String::from_utf8_lossy(&buffer[..size]);
                let first_line = request.lines().next().unwrap_or("");
                let path = first_line.split_whitespace().nth(1).unwrap_or("/");
                let callback_url = Url::parse(&format!("http://localhost{path}"))
                    .map_err(|e| format!("Invalid OAuth callback: {e}"))?;
                let params: std::collections::HashMap<String, String> =
                    callback_url.query_pairs().map(|(k, v)| (k.into_owned(), v.into_owned())).collect();
                if let Some(error) = params.get("error") {
                    respond_to_browser(&mut stream, false);
                    return Err(format!("Google sign-in was cancelled or denied: {error}"));
                }
                if params.get("state").map(String::as_str) != Some(expected_state) {
                    respond_to_browser(&mut stream, false);
                    return Err("Google sign-in state validation failed. Please retry.".into());
                }
                let code = params.get("code").cloned().ok_or("Google did not return an authorization code")?;
                respond_to_browser(&mut stream, true);
                return Ok(code);
            }
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => thread::sleep(Duration::from_millis(150)),
            Err(e) => return Err(format!("OAuth callback listener failed: {e}")),
        }
    }
}

#[derive(serde::Deserialize)]
struct TokenResponse {
    access_token: String,
    refresh_token: Option<String>,
}

#[tauri::command]
fn google_sign_in() -> Result<GoogleProfile, String> {
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| format!("Could not start local sign-in callback: {e}"))?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let redirect_uri = format!("http://127.0.0.1:{port}/callback");
    let verifier = random_string(64);
    let challenge = URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()));
    let state = random_string(32);

    let mut auth_url = Url::parse("https://accounts.google.com/o/oauth2/v2/auth").unwrap();
    auth_url.query_pairs_mut()
        .append_pair("client_id", GOOGLE_CLIENT_ID)
        .append_pair("redirect_uri", &redirect_uri)
        .append_pair("response_type", "code")
        .append_pair("scope", "openid email profile https://www.googleapis.com/auth/youtube.readonly")
        .append_pair("code_challenge", &challenge)
        .append_pair("code_challenge_method", "S256")
        .append_pair("state", &state)
        .append_pair("access_type", "offline")
        .append_pair("prompt", "consent")
        .append_pair("include_granted_scopes", "true");

    open_browser(auth_url.as_str())?;
    let code = callback_code(listener, &state)?;
    let client = Client::builder().timeout(Duration::from_secs(30)).build().map_err(|e| e.to_string())?;
    let token_response = client.post("https://oauth2.googleapis.com/token")
        .form(&[
            ("client_id", GOOGLE_CLIENT_ID),
            ("client_secret", GOOGLE_CLIENT_SECRET),
            ("code", &code),
            ("code_verifier", &verifier),
            ("grant_type", "authorization_code"),
            ("redirect_uri", &redirect_uri),
        ])
        .send().map_err(|e| format!("Google token exchange failed: {e}"))?;
    let token_status = token_response.status();
    let token_body = token_response.text().map_err(|e| format!("Could not read Google's token response: {e}"))?;
    if !token_status.is_success() {
        return Err(format!("Google token exchange failed (HTTP {}): {}", token_status, token_body));
    }
    let token: TokenResponse = serde_json::from_str(&token_body)
        .map_err(|e| format!("Could not read Google token response: {e}; response: {token_body}"))?;

    let user: serde_json::Value = client.get("https://openidconnect.googleapis.com/v1/userinfo")
        .bearer_auth(&token.access_token)
        .send().map_err(|e| format!("Could not load your Google profile: {e}"))?
        .error_for_status().map_err(|e| format!("Google profile request failed: {e}"))?
        .json().map_err(|e| format!("Could not read your Google profile: {e}"))?;

    if let Some(refresh_token) = token.refresh_token.as_deref() {
        keyring::Entry::new("MallowTube", "google_refresh_token")
            .map_err(|e| format!("Could not access Windows secure storage: {e}"))?
            .set_password(refresh_token)
            .map_err(|e| format!("Could not save sign-in securely: {e}"))?;
    }
    *token_store().lock().map_err(|_| "Sign-in token storage is unavailable")? = Some(token.access_token);
    Ok(GoogleProfile {
        name: user["name"].as_str().unwrap_or("Google user").to_string(),
        email: user["email"].as_str().unwrap_or("").to_string(),
        picture: user["picture"].as_str().unwrap_or("").to_string(),
        signed_in: true,
    })
}

#[tauri::command]
fn google_sign_out() -> Result<(), String> {
    *token_store().lock().map_err(|_| "Sign-in token storage is unavailable")? = None;
    if let Ok(entry) = keyring::Entry::new("MallowTube", "google_refresh_token") { let _ = entry.delete_credential(); }
    Ok(())
}

#[tauri::command]
fn google_get_access_token() -> Result<Option<String>, String> {
    let mut store = token_store().lock().map_err(|_| "Sign-in token storage is unavailable")?;
    if store.is_some() { return Ok(store.clone()); }
    let entry = match keyring::Entry::new("MallowTube", "google_refresh_token") { Ok(entry) => entry, Err(_) => return Ok(None) };
    let refresh_token = match entry.get_password() { Ok(token) => token, Err(_) => return Ok(None) };
    let client = Client::builder().timeout(Duration::from_secs(30)).build().map_err(|e| e.to_string())?;
    let response = client.post("https://oauth2.googleapis.com/token")
        .form(&[("client_id", GOOGLE_CLIENT_ID), ("client_secret", GOOGLE_CLIENT_SECRET), ("refresh_token", refresh_token.as_str()), ("grant_type", "refresh_token")])
        .send().map_err(|e| format!("Google token refresh failed: {e}"))?;
    let status = response.status();
    let body = response.text().map_err(|e| e.to_string())?;
    if !status.is_success() { return Err(format!("Google token refresh failed (HTTP {}): {}", status, body)); }
    let token: TokenResponse = serde_json::from_str(&body).map_err(|e| format!("Could not read refreshed token: {e}"))?;
    *store = Some(token.access_token.clone());
    Ok(Some(token.access_token))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![google_sign_in, google_sign_out, google_get_access_token])
        .run(tauri::generate_context!())
        .expect("error while running MallowTube");
}
