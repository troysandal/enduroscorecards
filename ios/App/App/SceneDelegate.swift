import UIKit

/// iOS keeps the last answer to `supportedInterfaceOrientationsFor` when an iPhone Duo is folded or unfolded:
/// closed while sideways, the app would stay sideways, and opened again, it would be letterboxed. So have iOS
/// ask AppDelegate again whenever the scene changes shape, and on return in case it was folded meanwhile.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    @available(iOS 26.0, *)
    func windowScene(_ windowScene: UIWindowScene, didUpdateEffectiveGeometry previous: UIWindowScene.Geometry) {
        recheckOrientations(windowScene)
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        if let windowScene = scene as? UIWindowScene { recheckOrientations(windowScene) }
    }

    private func recheckOrientations(_ scene: UIWindowScene) {
        for window in scene.windows {
            // Something may cover the app (camera, scanner, share sheet). Only the full-screen one on top
            // decides, and iOS ignores the rest, so tell them all.
            var controller = window.rootViewController
            while let current = controller {
                current.setNeedsUpdateOfSupportedInterfaceOrientations()
                controller = current.presentedViewController
            }
        }
    }
}
