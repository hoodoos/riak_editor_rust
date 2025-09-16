const { invoke } = window.__TAURI__.core;

let urlInputEl;
let usernameInputEl;
let passwordInputEl;
let editor;
let currentLinks = null; // Store current links
let linksEditorEl;
let isLinksVisible = false;

require.config({ paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.44.0/min/vs' } });

require(['vs/editor/editor.main'], function() {
    editor = monaco.editor.create(document.getElementById('editor'), {
        value: '',
        language: 'json',
        theme: 'vs-dark',
        automaticLayout: true,
        formatOnPaste: true,
        formatOnType: true,
        minimap: {
            enabled: false
        }
    });
});

function toggleLinksPanel() {
    isLinksVisible = !isLinksVisible;
    document.getElementById('links-panel').classList.toggle('hidden');
    document.getElementById('links-button').textContent = isLinksVisible ? 'Hide Links' : 'Show Links';

    // Update editor when showing/hiding links
    if (isLinksVisible) {
        linksEditorEl.value = currentLinks || '';
    }
}

async function fetchDocument() {
    try {
        const params = {
            url: urlInputEl.value,
            username: usernameInputEl.value,
            password: passwordInputEl.value
        };
        console.log('Fetching with params:', params);

        const response = await invoke("fetch_riak", { params });
        console.log('Headers:', response.headers);

        // Store links if present
        currentLinks = response.headers['link'] || null;
        if (isLinksVisible) {
            linksEditorEl.value = currentLinks || '';
        }

        // Update last modified timestamp
        const lastModified = response.headers['last-modified'] || '-';
        document.querySelector('#last-modified').textContent = lastModified;

        // Try to parse and format JSON
        try {
            const jsonObj = JSON.parse(response.content);
            const formatted = JSON.stringify(jsonObj, null, 2);
            editor.setValue(formatted);
        } catch (e) {
            // If not JSON, show as plain text
            editor.setValue(response.content);
        }
    } catch (error) {
        console.error('Fetch error:', error);
        editor.setValue(`Error: ${error}`);
        document.querySelector('#last-modified').textContent = '-';
        currentLinks = null;
        if (isLinksVisible) {
            linksEditorEl.value = '';
        }
    }
}

async function saveDocument() {
    try {
        const params = {
            url: urlInputEl.value,
            username: usernameInputEl.value,
            password: passwordInputEl.value,
            content: editor.getValue(),
            links: isLinksVisible ? linksEditorEl.value : currentLinks
        };
        console.log('Saving with params:', params);

        const response = await invoke("save_riak", { params });
        console.log('Save response:', response);
    } catch (error) {
        console.error('Save error:', error);
        alert(`Error saving: ${error}`);
    }
}

window.addEventListener("DOMContentLoaded", () => {
    urlInputEl = document.querySelector("#url-input");
    usernameInputEl = document.querySelector("#username-input");
    passwordInputEl = document.querySelector("#password-input");
    linksEditorEl = document.querySelector("#links-editor");

    // Add Enter key handler for URL input
    urlInputEl.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            fetchDocument();
        }
    });

    document.querySelector("#fetch-button").addEventListener("click", (e) => {
        e.preventDefault();
        fetchDocument();
    });

    document.querySelector("#save-button").addEventListener("click", (e) => {
        e.preventDefault();
        saveDocument();
    });

    document.querySelector("#links-button").addEventListener("click", (e) => {
        e.preventDefault();
        toggleLinksPanel();
    });
});