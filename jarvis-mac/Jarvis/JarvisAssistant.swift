import Foundation
import AVFoundation
import Speech
import AppKit
import Combine

@MainActor
final class JarvisAssistant: ObservableObject {
    @Published var status = "Prêt"
    @Published var transcript = ""
    @Published var reply = "Bonjour. Je suis JARVIS. Comment puis-je vous aider ?"
    @Published var isListening = false
    @Published var selectedLanguage = "Français"

    private let synthesizer = AVSpeechSynthesizer()
    private let audioEngine = AVAudioEngine()
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var wakeWordSeen = false

    private var speechLocale: Locale {
        Locale(identifier: selectedLanguage == "English" ? "en-GB" : "fr-FR")
    }

    func selectLanguage(_ language: String) {
        guard language != selectedLanguage else { return }
        let wasListening = isListening
        if wasListening { stopListening() }
        selectedLanguage = language
        status = language == "English" ? "English selected" : "Français sélectionné"
        if wasListening { startListening() }
    }

    func startListening() {
        guard !isListening else { return }
        status = selectedLanguage == "English" ? "Requesting permissions…" : "Demande des autorisations…"
        SFSpeechRecognizer.requestAuthorization { [weak self] auth in
            DispatchQueue.main.async {
                guard let self else { return }
                guard auth == .authorized else {
                    self.status = self.selectedLanguage == "English"
                        ? "Allow speech recognition in System Settings."
                        : "Autorisez la reconnaissance vocale dans Réglages Système."
                    return
                }
                AVCaptureDevice.requestAccess(for: .audio) { granted in
                    DispatchQueue.main.async {
                        guard granted else {
                            self.status = self.selectedLanguage == "English"
                                ? "Allow microphone access in System Settings."
                                : "Autorisez le microphone dans Réglages Système."
                            return
                        }
                        self.beginRecognition()
                    }
                }
            }
        }
    }

    func stopListening() {
        audioEngine.stop()
        audioEngine.inputNode.removeTap(onBus: 0)
        request?.endAudio()
        task?.cancel()
        task = nil
        request = nil
        isListening = false
        status = selectedLanguage == "English" ? "Paused" : "En pause"
    }

    private func beginRecognition() {
        let recognizer = SFSpeechRecognizer(locale: speechLocale)
        guard let recognizer, recognizer.isAvailable else {
            status = selectedLanguage == "English"
                ? "Speech recognition is unavailable for this language."
                : "Reconnaissance vocale indisponible pour cette langue."
            return
        }
        do {
            let req = SFSpeechAudioBufferRecognitionRequest()
            req.shouldReportPartialResults = true
            if recognizer.supportsOnDeviceRecognition {
                req.requiresOnDeviceRecognition = true
            }
            request = req
            let input = audioEngine.inputNode
            input.removeTap(onBus: 0)
            input.installTap(onBus: 0, bufferSize: 1024, format: input.outputFormat(forBus: 0)) { buffer, _ in
                req.append(buffer)
            }
            audioEngine.prepare()
            try audioEngine.start()
            isListening = true
            status = selectedLanguage == "English" ? "Listening. Say “Jarvis”." : "J'écoute. Dites « Jarvis »."
            task = recognizer.recognitionTask(with: req) { [weak self] result, error in
                guard let self else { return }
                if let result {
                    let text = result.bestTranscription.formattedString
                    Task { @MainActor in self.processRecognizedText(text, isFinal: result.isFinal) }
                }
                if error != nil {
                    Task { @MainActor in
                        self.stopListening()
                        self.status = self.selectedLanguage == "English"
                            ? "Listening stopped. Press Listen to try again."
                            : "Écoute interrompue. Appuyez sur Écouter pour reprendre."
                    }
                }
            }
        } catch {
            status = "Microphone error: \(error.localizedDescription)"
        }
    }

    private func processRecognizedText(_ text: String, isFinal: Bool) {
        transcript = text
        let normalized = text.lowercased()
        if !wakeWordSeen {
            if normalized.contains("jarvis") {
                wakeWordSeen = true
                let afterWake = normalized.components(separatedBy: "jarvis").last ?? ""
                if afterWake.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    speak(selectedLanguage == "English" ? "I'm listening." : "Je vous écoute.")
                    status = selectedLanguage == "English" ? "Wake word detected." : "Mot de réveil détecté."
                } else {
                    handleCommand(afterWake)
                }
            }
        } else if isFinal {
            handleCommand(normalized)
        }
        if isFinal { wakeWordSeen = false }
    }

    func handleTypedCommand(_ command: String) {
        handleCommand(command.lowercased())
    }

    private func handleCommand(_ raw: String) {
        let command = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !command.isEmpty else { return }
        let english = selectedLanguage == "English"

        if command.contains("ouvre safari") || command.contains("open safari") || command == "safari" {
            NSWorkspace.shared.launchApplication("Safari")
            speak(english ? "Opening Safari." : "J'ouvre Safari.")
        } else if command.contains("ouvre finder") || command.contains("open finder") || command == "finder" {
            NSWorkspace.shared.launchApplication("Finder")
            speak(english ? "Opening Finder." : "J'ouvre le Finder.")
        } else if command.contains("ouvre discord") || command.contains("open discord") || command == "discord" {
            NSWorkspace.shared.launchApplication("Discord")
            speak(english ? "Opening Discord." : "J'ouvre Discord.")
        } else if command.contains("quelle heure") || command.contains("donne l'heure") || command.contains("what time") {
            let formatter = DateFormatter()
            formatter.locale = Locale(identifier: english ? "en_GB" : "fr_FR")
            formatter.timeStyle = .short
            speak(english ? "The time is \(formatter.string(from: Date()))." : "Il est \(formatter.string(from: Date())).")
        } else if command.contains("ouvre google") || command.contains("open google") || command.contains("recherche sur internet") || command.contains("search the web") {
            NSWorkspace.shared.open(URL(string: "https://www.google.com")!)
            speak(english ? "Opening your browser." : "J'ouvre votre navigateur.")
        } else {
            speak(english
                ? "I don't have that capability yet. It can be added in a future version."
                : "Je n'ai pas encore cette compétence. Elle pourra être ajoutée dans une prochaine version.")
        }
        status = english ? "Command processed." : "Commande traitée."
    }

    func speak(_ text: String) {
        reply = text
        let language = selectedLanguage == "English" ? "en-GB" : "fr-FR"
        let availableVoices = AVSpeechSynthesisVoice.speechVoices().filter { $0.language == language }
        // Prefer a male system voice when macOS provides one; otherwise use its best default for that language.
        let preferredVoice = availableVoices.first { $0.gender == .male } ?? AVSpeechSynthesisVoice(language: language)
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = preferredVoice
        utterance.rate = 0.46
        utterance.pitchMultiplier = 0.88
        utterance.volume = 1.0
        synthesizer.stopSpeaking(at: .immediate)
        synthesizer.speak(utterance)
    }
}
