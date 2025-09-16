// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

#[derive(Debug, Deserialize)]
struct FetchParams {
    url: String,
    username: String,
    password: String,
}

#[derive(Debug, Serialize)]
struct RiakResponse {
    content: String,
    headers: HashMap<String, String>,
}

#[derive(Debug, Deserialize)]
struct SaveParams {
    url: String,
    username: String,
    password: String,
    content: String,
    links: Option<String>,
}

#[tauri::command]
async fn fetch_riak(params: FetchParams) -> Result<RiakResponse, String> {
    let client = reqwest::Client::builder()
        .gzip(true)
        .build()
        .map_err(|e| e.to_string())?;
    
    let response = client
        .get(&params.url)
        .header("Accept-Encoding", "gzip")
        .basic_auth(params.username, Some(params.password))
        .send()
        .await
        .map_err(|e| e.to_string())?;
    
    // Extract headers
    let mut headers = HashMap::new();
    for (name, value) in response.headers() {
        if let Ok(v) = value.to_str() {
            headers.insert(name.to_string(), v.to_string());
        }
    }

    let content = if response.status() == reqwest::StatusCode::NOT_FOUND {
        "{}".to_string()
    } else if !response.status().is_success() {
        return Err(format!("HTTP error: {}", response.status()));
    } else {
        response.text()
            .await
            .map_err(|e| e.to_string())?
    };
    
    Ok(RiakResponse { content, headers })
}

#[tauri::command]
async fn save_riak(params: SaveParams) -> Result<RiakResponse, String> {
    let client = reqwest::Client::builder()
        .gzip(true)
        .build()
        .map_err(|e| e.to_string())?;
    
    let mut request = client
        .put(&params.url)
        .basic_auth(params.username, Some(params.password))
        .header("Content-Type", "application/json");

    // Add Link header if we have links
    if let Some(links) = params.links {
        request = request.header("Link", links);
    }

    let response = request
        .body(params.content)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !response.status().is_success() {
        return Err(format!("HTTP error: {}", response.status()));
    }

    // Return headers from response
    let mut headers = HashMap::new();
    for (name, value) in response.headers() {
        if let Ok(v) = value.to_str() {
            headers.insert(name.to_string(), v.to_string());
        }
    }

    Ok(RiakResponse {
        content: "".to_string(),
        headers,
    })
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![fetch_riak, save_riak])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
