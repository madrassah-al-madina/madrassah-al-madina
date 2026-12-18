import SwiftUI

@main
struct JarvisApp: App {
    @StateObject private var assistant = JarvisAssistant()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(assistant)
                .frame(minWidth: 620, minHeight: 520)
        }
        .windowStyle(.titleBar)
    }
}
