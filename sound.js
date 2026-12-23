class SoundManager {
    constructor() {
        this.sounds = {};
    }

    load(name, src, loop = false, volume = 1.0) {
        const audio = new Audio(src);
        audio.loop = loop;
        audio.volume = volume;
        this.sounds[name] = audio;
    }

    play(name) {
        const s = this.sounds[name];
        if (!s) return;
        s.currentTime = 0;
        s.play();
    }

    stop(name) {
        const s = this.sounds[name];
        if (!s) return;
        s.pause();
        s.currentTime = 0;
    }
}
