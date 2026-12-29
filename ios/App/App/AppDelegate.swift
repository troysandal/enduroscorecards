import UIKit
import Capacitor

class AppDelegate: NSObject, UIApplicationDelegate {

    func application(_ application: UIApplication,
                     configurationForConnecting connectingSceneSession: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: nil, sessionRole: connectingSceneSession.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }

    func application(_ application: UIApplication,
                     supportedInterfaceOrientationsFor window: UIWindow?) -> UIInterfaceOrientationMask {
        // Info.plist lists every orientation because iOS letterboxes an app on the open iPhone Duo if it
        // is locked to portrait there. So phones are locked here instead, except on the Duo's inner screen.
        if UIDevice.current.userInterfaceIdiom == .phone {
            guard let screen = window?.windowScene?.screen else { return .portrait }
            return screen.isOuter ? .portrait : .all
        }
        return ApplicationDelegateProxy.shared.application(application, supportedInterfaceOrientationsFor: window)
    }
}

private extension UIScreen {
    /// Every iPhone's only screen, or the one outside a folded iPhone Duo. UIScreen.main is always that one,
    /// even when the app starts with the phone open. Compared with it rather than with a fixed size, because
    /// the inner screen reports the size of the letterbox (469x669pt) while the app is letterboxed.
    var isOuter: Bool {
        func sides(_ screen: UIScreen) -> [CGFloat] { [screen.bounds.width, screen.bounds.height].sorted() }
        return sides(self) == sides(.main)
    }
}
