class TorchController {
    constructor() {
        this.track = null;
        this.isTorchOn = false;
        this.strobeInterval = null;
        this.strobeFrequency = 12; // Hz
        this.isStrobing = false;
        this.brightness = 1.0;

        this.ui = {
            mainView: document.getElementById('main-view'),
            strobeView: document.getElementById('strobe-view'),
            flashOverlay: document.getElementById('flash-overlay'),
            powerBtn: document.getElementById('power-btn'),
            powerIcon: document.getElementById('power-icon'),
            torchStatusText: document.getElementById('torch-status-text'),
            brightnessFill: document.getElementById('brightness-fill'),
            brightnessHandle: document.getElementById('brightness-handle'),
            brightnessText: document.getElementById('brightness-text'),
            sosBtn: document.getElementById('sos-btn'),
            strobeNavBtn: document.getElementById('strobe-nav-btn'), // The "timer" button or similar
            strobeStartBtn: document.getElementById('strobe-start-btn'),
            strobeBackBtn: document.getElementById('strobe-back-btn'),
            strobeSliderArea: document.getElementById('strobe-slider-area'),
            strobeFreqText: document.getElementById('strobe-freq-text'),
            strobeSliderThumb: document.getElementById('strobe-slider-thumb'),
            strobeSliderTrack: document.getElementById('strobe-slider-track'),

            navLight: document.getElementById('nav-light'),
            navColor: document.getElementById('nav-color'),
            navUsage: document.getElementById('nav-usage'),

            flashOffBtn: document.getElementById('flash-off-btn'),
            presetSosBtn: document.getElementById('preset-sos-btn'),
            presetBurstBtn: document.getElementById('preset-burst-btn'),
            presetSteadyBtn: document.getElementById('preset-steady-btn'),
        };

        this.init();
    }

    init() {
        // Event Listeners
        this.ui.powerBtn.addEventListener('click', () => {
            this.requestPermissions().then(() => {
                this.toggleTorch();
            });
        });

        // Navigation
        this.ui.strobeNavBtn.addEventListener('click', () => this.switchView('strobe'));
        if (this.ui.strobeBackBtn) this.ui.strobeBackBtn.addEventListener('click', () => this.switchView('main'));
        this.ui.navLight.addEventListener('click', (e) => {
            e.preventDefault();
            this.switchView('main');
        });

        // Strobe
        this.ui.strobeStartBtn.addEventListener('click', () => {
            // Ensure permissions on strobe start too if not already granted
            this.requestPermissions().then(() => {
                this.toggleStrobe();
            });
        });

        // SOS
        this.ui.sosBtn.addEventListener('click', () => {
            this.requestPermissions().then(() => {
                this.toggleSOS();
            });
        });

        // Flash Off (Explicit Off)
        if (this.ui.flashOffBtn) {
            this.ui.flashOffBtn.addEventListener('click', () => {
                this.stopStrobe();
                this.toggleTorch(false);
            });
        }

        // Strobe Presets
        if (this.ui.presetSosBtn) this.ui.presetSosBtn.addEventListener('click', () => this.toggleSOS());
        if (this.ui.presetBurstBtn) this.ui.presetBurstBtn.addEventListener('click', () => {
            this.strobeFrequency = 20; // Max speed
            this.updateStrobeUI();
            if (!this.isStrobing) this.startStrobe();
        });
        if (this.ui.presetSteadyBtn) this.ui.presetSteadyBtn.addEventListener('click', () => {
            this.stopStrobe();
            this.toggleTorch(true);
        });

        // Placeholder Nav
        if (this.ui.navColor) this.ui.navColor.addEventListener('click', (e) => { e.preventDefault(); alert('Color settings coming soon!'); });
        if (this.ui.navUsage) this.ui.navUsage.addEventListener('click', (e) => { e.preventDefault(); alert('Usage history coming soon!'); });

        // Brightness (Visual Simulation for now)
        // Simple click tracking on the bar could be added here

        // Strobe Slider Interaction (Simplified)
        this.setupStrobeSlider();
    }

    async requestPermissions() {
        // Only request if not already requested/checked
        if (this.track !== null) return;

        // Prevent multiple simultaneous requests
        if (this.permissionRequestPending) return;
        this.permissionRequestPending = true;

        // Initialize Camera for Torch
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: {
                    facingMode: 'environment'
                }
            });
            this.track = stream.getVideoTracks()[0];

            // Check capabilities
            const capabilities = this.track.getCapabilities();
            if (!capabilities.torch) {
                console.warn('Torch not supported on this device/browser.');
                this.track = null; // Fallback to screen only
            }
        } catch (err) {
            console.warn('Camera access denied or unavailable. Using screen fallback.', err);
        } finally {
            this.permissionRequestPending = false;
        }
    }

    async toggleTorch(forceState = null) {
        const newState = forceState !== null ? forceState : !this.isTorchOn;
        this.isTorchOn = newState;

        let hardwareTorchSuccess = false;

        // Hardware Torch
        if (this.track) {
            try {
                await this.track.applyConstraints({
                    advanced: [{ torch: this.isTorchOn }]
                });
                hardwareTorchSuccess = true;
            } catch (err) {
                console.error('Torch applyConstraints failed', err);
            }
        }

        // Screen Fallback Logic
        // Only use screen fallback if hardware torch is NOT working
        if (this.isTorchOn) {
            if (!hardwareTorchSuccess) {
                this.ui.flashOverlay.classList.add('screen-torch-on');
                this.ui.flashOverlay.style.opacity = this.brightness;
            }

            // UI Updates
            this.ui.powerBtn.classList.add('glow-active');
            this.ui.powerIcon.classList.add('text-primary');
            this.ui.powerIcon.classList.remove('text-slate-600');
            this.ui.torchStatusText.textContent = "Flashlight On";
        } else {
            this.ui.flashOverlay.classList.remove('screen-torch-on');
            this.ui.flashOverlay.style.opacity = 0;

            // UI Updates
            this.ui.powerBtn.classList.remove('glow-active');
            this.ui.powerIcon.classList.remove('text-primary');
            this.ui.powerIcon.classList.add('text-slate-600');
            this.ui.torchStatusText.textContent = "Flashlight Off";
        }
    }

    toggleStrobe() {
        if (this.isStrobing) {
            this.stopStrobe();
        } else {
            this.startStrobe();
        }
    }

    startStrobe() {
        this.isStrobing = true;
        this.ui.strobeStartBtn.innerHTML = `<span class="material-symbols-outlined text-5xl mb-2">stop</span><span class="text-lg font-bold tracking-wide uppercase">Stop</span>`;
        this.ui.strobeStartBtn.classList.replace('bg-primary', 'bg-red-500');

        const intervalMs = 1000 / this.strobeFrequency;

        this.strobeInterval = setInterval(() => {
            this.toggleTorch(!this.isTorchOn);
        }, intervalMs);
    }

    stopStrobe() {
        this.isStrobing = false;
        clearInterval(this.strobeInterval);
        this.strobeInterval = null;
        this.toggleTorch(false); // Turn off

        this.ui.strobeStartBtn.innerHTML = `<span class="material-symbols-outlined text-5xl mb-2" style="font-variation-settings: 'FILL' 1">electric_bolt</span><span class="text-lg font-bold tracking-wide uppercase">Start</span>`;
        this.ui.strobeStartBtn.classList.replace('bg-red-500', 'bg-primary');
    }

    toggleSOS() {
        if (this.strobeInterval) this.stopStrobe();
        // Simple SOS implementation (just starts strobe for now, or true morse later)
        // For distinct SOS, we'd use a timeout sequence.
        // Let's implement a basic visual indicator that SOS is active by strobing slowly
        this.strobeFrequency = 3; // Slow strobe
        this.updateStrobeUI();
        this.startStrobe();
    }

    switchView(viewName) {
        if (viewName === 'strobe') {
            this.ui.mainView.classList.remove('active');
            this.ui.strobeView.classList.add('active');
        } else {
            this.ui.strobeView.classList.remove('active');
            this.ui.mainView.classList.add('active');
        }
    }

    setupStrobeSlider() {
        const sliderArea = this.ui.strobeSliderArea;
        const track = this.ui.strobeSliderTrack;

        if (!sliderArea || !track) return;

        let isDragging = false;

        const updateSlider = (clientY) => {
            const rect = sliderArea.getBoundingClientRect();
            // Calculate y position relative to the slider area height
            // We want 0 at the bottom, so we invert logic or check CSS
            // CSS: .vertical-slider is bottom-to-top usually, but here we used absolute positioning.
            // HTML structure: flex column, invalid.
            // Let's rely on visuals: the bottom div is the filled part.

            // clientY is from top.
            // y relative to top of container
            const y = clientY - rect.top;
            const height = rect.height;

            // Percentage filled (bottom is 0% y-wise? No, bottom is 100% y-wise in coords).
            // Visual: Bottom of container is "Slow", Top is "Fast".
            // So Top (y=0) should be 100% fill (or max freq), Bottom (y=height) should be 0% fill.

            // fill percentage = 1 - (y / height)
            let percentage = 1 - (y / height);

            // Clamp
            percentage = Math.max(0, Math.min(1, percentage));

            // Logarithmic scale often feels better for frequency, but linear is fine for 1-20Hz
            this.strobeFrequency = Math.round(1 + (percentage * 19)); // 1 to 20 Hz
            this.updateStrobeUI();
        };

        // Pointer Events for unified Touch/Mouse drag support
        sliderArea.addEventListener('pointerdown', (e) => {
            isDragging = true;
            sliderArea.setPointerCapture(e.pointerId);
            updateSlider(e.clientY);
        });

        sliderArea.addEventListener('pointermove', (e) => {
            if (!isDragging) return;
            e.preventDefault(); // Prevent scrolling while dragging slider
            updateSlider(e.clientY);
        });

        sliderArea.addEventListener('pointerup', (e) => {
            isDragging = false;
            sliderArea.releasePointerCapture(e.pointerId);
        });

        sliderArea.addEventListener('pointercancel', (e) => {
            isDragging = false;
            sliderArea.releasePointerCapture(e.pointerId);
        });
    }

    updateStrobeUI() {
        this.ui.strobeFreqText.textContent = `${this.strobeFrequency} Hz`;
        const percentage = (this.strobeFrequency - 1) / 19;

        // Update visual slider
        this.ui.strobeSliderTrack.firstElementChild.style.height = `${percentage * 100}%`;
        this.ui.strobeSliderThumb.style.bottom = `${percentage * 100}%`;
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    window.app = new TorchController();
});
