import SwiftUI

struct ContentView: View {
    @EnvironmentObject private var assistant: JarvisAssistant
    @State private var command = ""

    var body: some View {
        ZStack {
            LinearGradient(colors: [Color(red: 0.015, green: 0.04, blue: 0.12), .black],
                           startPoint: .topLeading, endPoint: .bottomTrailing)
                .ignoresSafeArea()
            VStack(spacing: 20) {
                Text("J.A.R.V.I.S.").font(.system(size: 34, weight: .light, design: .rounded))
                    .tracking(7).foregroundStyle(Color.cyan)
                Text("PERSONAL AI • MAC EDITION").font(.caption2).tracking(3).foregroundStyle(.white.opacity(0.55))

                Picker("Language", selection: Binding(
                    get: { assistant.selectedLanguage },
                    set: { assistant.selectLanguage($0) }
                )) {
                    Text("Français").tag("Français")
                    Text("English").tag("English")
                }
                .pickerStyle(.segmented)
                .frame(maxWidth: 240)

                ZStack {
                    Circle().stroke(Color.cyan.opacity(0.25), lineWidth: 2).frame(width: 190, height: 190)
                    Circle().stroke(Color.cyan.opacity(0.55), lineWidth: 1).frame(width: 150, height: 150)
                    Circle().fill(RadialGradient(colors: [.cyan.opacity(0.35), .blue.opacity(0.08), .clear], center: .center, startRadius: 2, endRadius: 90))
                        .frame(width: 180, height: 180)
                    Image(systemName: assistant.isListening ? "waveform" : "cpu")
                        .font(.system(size: 54, weight: .ultraLight)).foregroundStyle(.cyan)
                    Circle().stroke(.cyan.opacity(0.3), lineWidth: 1).frame(width: 210, height: 210)
                }.padding(.vertical, 4)

                Text(assistant.status).foregroundStyle(.white.opacity(0.8))
                Text(assistant.reply).font(.title3).foregroundStyle(.white).multilineTextAlignment(.center)
                    .frame(maxWidth: 460)
                if !assistant.transcript.isEmpty {
                    Text("\(assistant.selectedLanguage == "English" ? "Heard" : "Entendu") : \(assistant.transcript)")
                        .font(.caption).foregroundStyle(.white.opacity(0.55))
                }
                Button {
                    assistant.isListening ? assistant.stopListening() : assistant.startListening()
                } label: {
                    Label(
                        assistant.isListening
                            ? (assistant.selectedLanguage == "English" ? "Stop listening" : "Arrêter l'écoute")
                            : (assistant.selectedLanguage == "English" ? "Listen for “Jarvis”" : "Écouter « Jarvis »"),
                        systemImage: assistant.isListening ? "mic.slash.fill" : "mic.fill"
                    )
                }.buttonStyle(.borderedProminent).tint(.cyan)

                HStack {
                    TextField(assistant.selectedLanguage == "English" ? "Type a command…" : "Écris une commande…", text: $command)
                        .textFieldStyle(.roundedBorder)
                        .onSubmit { assistant.handleTypedCommand(command); command = "" }
                    Button(assistant.selectedLanguage == "English" ? "Send" : "Envoyer") {
                        assistant.handleTypedCommand(command)
                        command = ""
                    }.buttonStyle(.bordered)
                }.frame(maxWidth: 460)
                Text(assistant.selectedLanguage == "English"
                     ? "Listening is visible and can be stopped at any time."
                     : "L'écoute est visible et peut être arrêtée à tout moment.")
                    .font(.caption2).foregroundStyle(.white.opacity(0.45))
            }.padding(32)
        }
        .preferredColorScheme(.dark)
    }
}
