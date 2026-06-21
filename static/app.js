/**
 * BandFlow - App Logic
 */
const engine = new MusicEngine();

let musicData = null;
let arrangement = null;
let currentMode = "original";
let currentStyle = "pop";
let selectedInstruments = { melody: "piano", bass: "bass", chords: "piano" };

// DOM
const uploadArea = document.getElementById("uploadArea");
const fileInput = document.getElementById("fileInput");
const previewArea = document.getElementById("previewArea");
const previewImage = document.getElementById("previewImage");
const resetBtn = document.getElementById("resetBtn");
const controlsSection = document.getElementById("controlsSection");
const styleSelector = document.getElementById("styleSelector");
const tempoSlider = document.getElementById("tempoSlider");
const tempoValue = document.getElementById("tempoValue");
const playBtn = document.getElementById("playBtn");
const stopBtn = document.getElementById("stopBtn");
const arrangeBtn = document.getElementById("arrangeBtn");
const status = document.getElementById("status");
const statusText = document.getElementById("statusText");
const infoSection = document.getElementById("infoSection");
const bassChannel = document.getElementById("bassChannel");
const chordsChannel = document.getElementById("chordsChannel");
const drumsChannel = document.getElementById("drumsChannel");

// Upload
uploadArea.addEventListener("click", () => fileInput.click());
uploadArea.addEventListener("dragover", (e) => { e.preventDefault(); uploadArea.classList.add("dragover"); });
uploadArea.addEventListener("dragleave", () => uploadArea.classList.remove("dragover"));
uploadArea.addEventListener("drop", (e) => {
    e.preventDefault();
    uploadArea.classList.remove("dragover");
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith("image/")) handleFile(file);
});
fileInput.addEventListener("change", (e) => { if (e.target.files[0]) handleFile(e.target.files[0]); });
resetBtn.addEventListener("click", resetUpload);

// Mode
document.querySelectorAll(".seg-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".seg-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        currentMode = btn.dataset.mode;
        updateModeUI();
    });
});

// Style
document.querySelectorAll(".tag").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".tag").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        currentStyle = btn.dataset.style;
        arrangement = null;
    });
});

// Tempo
tempoSlider.addEventListener("input", (e) => {
    tempoValue.textContent = e.target.value;
    engine.setTempo(parseInt(e.target.value));
});

// Transport
playBtn.addEventListener("click", handlePlay);
stopBtn.addEventListener("click", handleStop);
arrangeBtn.addEventListener("click", handleArrange);

// Mixer
document.querySelectorAll(".mixer-row").forEach(row => {
    const track = row.dataset.instrument;
    const slider = row.querySelector(".volume-slider");
    const muteBtn = row.querySelector(".mute-btn");
    const select = row.querySelector(".instrument-select");

    if (slider) slider.addEventListener("input", (e) => engine.setVolume(track, parseInt(e.target.value)));
    if (muteBtn) muteBtn.addEventListener("click", () => {
        muteBtn.classList.toggle("muted");
        engine.setMute(track, muteBtn.classList.contains("muted"));
    });
    if (select) select.addEventListener("change", (e) => { selectedInstruments[track] = e.target.value; });
});

function handleFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
        previewImage.src = e.target.result;
        uploadArea.hidden = true;
        previewArea.hidden = false;
    };
    reader.readAsDataURL(file);
    recognizeMusic(file);
}

async function recognizeMusic(file) {
    showStatus("AI가 악보를 분석하고 있습니다...");
    const formData = new FormData();
    formData.append("file", file);

    try {
        const res = await fetch("/api/recognize", { method: "POST", body: formData });
        if (!res.ok) throw new Error(`인식 실패 (${res.status})`);
        musicData = await res.json();
        if (musicData.error) { showStatus(musicData.error); return; }

        displayMusicInfo(musicData);
        controlsSection.hidden = false;
        hideStatus();

        if (musicData.tempo) {
            tempoSlider.value = musicData.tempo;
            tempoValue.textContent = musicData.tempo;
            engine.setTempo(musicData.tempo);
        }
    } catch (err) {
        showStatus(err.message);
    }
}

function displayMusicInfo(data) {
    document.getElementById("infoTitle").textContent = data.title || "Untitled";
    document.getElementById("infoKey").textContent = data.key || "-";
    document.getElementById("infoTime").textContent = data.timeSignature ? `${data.timeSignature.beats}/${data.timeSignature.beatType}` : "-";
    document.getElementById("infoTempo").textContent = data.tempo ? `${data.tempo} BPM` : "-";
    document.getElementById("infoNotes").textContent = data.notes ? `${data.notes.length}개` : "-";
    infoSection.hidden = false;
}

async function handlePlay() {
    await engine.init();
    if (!musicData) return;

    if (currentMode === "band" && !arrangement) {
        await handleArrange();
        if (!arrangement) return;
    }

    engine.play(musicData, {
        melodyInstrument: selectedInstruments.melody,
        bassInstrument: selectedInstruments.bass,
        chordsInstrument: selectedInstruments.chords,
        mode: currentMode,
        arrangement,
    });

    playBtn.classList.add("playing");
    const lastNote = musicData.notes[musicData.notes.length - 1];
    if (lastNote) {
        const totalMs = (lastNote.startBeat + 4) * (60 / engine.tempo) * 1000;
        setTimeout(() => playBtn.classList.remove("playing"), totalMs);
    }
}

function handleStop() {
    engine.stop();
    playBtn.classList.remove("playing");
}

async function handleArrange() {
    if (!musicData) return;
    showStatus(`${currentStyle} 스타일로 편곡 생성 중...`);
    arrangeBtn.disabled = true;

    try {
        const res = await fetch("/api/arrange", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ notes: musicData.notes, style: currentStyle, key: musicData.key, timeSignature: musicData.timeSignature }),
        });
        if (!res.ok) throw new Error("편곡 실패");
        arrangement = await res.json();
        if (arrangement.error) { showStatus(arrangement.error); arrangement = null; return; }
        hideStatus();
    } catch (err) {
        showStatus(err.message);
        arrangement = null;
    } finally {
        arrangeBtn.disabled = false;
    }
}

function updateModeUI() {
    const band = currentMode === "band";
    styleSelector.hidden = !band;
    bassChannel.hidden = !band;
    chordsChannel.hidden = !band;
    drumsChannel.hidden = !band;
    arrangeBtn.hidden = !band;
}

function resetUpload() {
    uploadArea.hidden = false;
    previewArea.hidden = true;
    controlsSection.hidden = true;
    infoSection.hidden = true;
    hideStatus();
    musicData = null;
    arrangement = null;
    fileInput.value = "";
    engine.stop();
    playBtn.classList.remove("playing");
}

function showStatus(text) { status.hidden = false; statusText.textContent = text; }
function hideStatus() { status.hidden = true; }
