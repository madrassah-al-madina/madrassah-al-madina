import Foundation
import AVFoundation
import Speech
import AppKit

@MainActor
final class JarvisAssistant: ObservableObject {
    @Published var status = "Prêt"
    @Published var transcript = ""
    @Published var reply = "Bonjour. Je suis JARVIS. Comment puis-je vous aider ?"
    @Published var isListening = false

    private let synthesizer = AVSpeechSynthesizer()
    private let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "fr-FR"))
    private let audioEngine = AVAudioEngine()
    private var request: SFSpeechAudioBufferRecognitionRequest?
    private var task: SFSpeechRecognitionTask?
    private var wakeWordSeen = false

    func startListening() {
        guard !isListening else { return }
        status = "Demande des autorisations…"
        SFSpeechRecognizer.requestAuthorization { [weak self] auth in
            DispatchQueue.main.async {
                guard let self else { return }
                guard auth == .authorized else {
                    self.status = "Autorisez la reconnaissance vocale dans Réglages Système."
                    return
                }
                AVAudioApplication.requestRecordPermission { granted in
                    DispatchQueue.main.async {
                        guard granted else {
                            self.status = "Autorisez le microphone dans Réglages Système."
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
        status = "En pause"
    }

    private func beginRecognition() {
        guard let recognizer, recognizer.isAvailable else {
            status = "Reconnaissance vocale indisponible."
            return
        }
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.record, mode: .measurement, options: .duckOthers)
            try session.setActive(true)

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
            status = "J'écoute. Dites « Jarvis »."
            task = recognizer.recognitionTask(with: req) { [weak self] result, error in
                guard let self else { return }
                if let result {
                    let text = result.bestTranscription.formattedString
                    Task { @MainActor in self.processRecognizedText(text, isFinal: result.isFinal) }
                }
                if error != nil {
                    Task { @MainActor in
                        self.stopListening()
                        self.status = "Écoute interrompue. Appuyez sur Écouter pour reprendre."
                    }
                }
            }
        } catch {
            status = "Impossible de démarrer le microphone : \(error.localizedDescription)"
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
                    speak("Je vous écoute.")
                    status = "Mot de réveil détecté."
                } else {
                    handleCommand(afterWake)
                }
            }
        } else if isFinal {
            handleCommand(normalized)
        }
        if isFinal {
            wakeWordSeen = false
            // Recognition is restarted by the user if the current speech session ends.
        }
    }

    func handleTypedCommand(_ command: String) {
        handleCommand(command.lowercased())
    }

    private func handleCommand(_ raw: String) {
        let command = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !command.isEmpty else { return }
        if command.contains("ouvre safari") || command == "safari" {
            NSWorkspace.shared.launchApplication("Safari")
            speak("J'ouvre Safari.")
        } else if command.contains("ouvre finder") || command == "finder" {
            NSWorkspace.shared.launchApplication("Finder")
            speak("J'ouvre le Finder.")
        } else if command.contains("ouvre discord") || command == "discord" {
            NSWorkspace.shared.launchApplication("Discord")
            speak("J'ouvre Discord.")
        } else if command.contains("quelle heure") || command.contains("donne l'heure") {
            let formatter = DateFormatter()
            formatter.locale = Locale(identifier: "fr_FR")
            formatter.timeStyle = .short
            speak("Il est \(formatter.string(from: Date())).")
        } else if command.contains("ouvre google") || command.contains("recherche sur internet") {
            NSWorkspace.shared.open(URL(string: "https://www.google.com")!)
            speak("J'ouvre votre navigateur.")
        } else {
            speak("Je n'ai pas encore cette compétence. Elle pourra être ajoutée dans une prochaine version.")
        }
        status = "Commande traitée."
    }

    func speak(_ text: String) {
        reply = text
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = AVSpeechSynthesisVoice(language: "fr-FR")
        utterance.rate = 0.48
        synthesizer.speak(utterance)
    }
}
