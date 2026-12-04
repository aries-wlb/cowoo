import { diagnosticErrorCode, writeDiagnosticLog } from '@cowoo/shared'
import { app, type BrowserWindow, dialog, type Session } from 'electron'

/**
 * Configures macOS Touch ID WebAuthn (Secure Enclave) before app.whenReady().
 * Requires a signed bundle with matching keychain-access-groups entitlement;
 * skips gracefully in unsigned local development builds.
 */
export function configureBrowserWebAuthn(): void {
  if (process.platform !== 'darwin') return
  const keychainAccessGroup = process.env['COWOO_KEYCHAIN_ACCESS_GROUP']?.trim()
  if (!keychainAccessGroup) return

  try {
    app.configureWebAuthn({
      touchID: { keychainAccessGroup }
    })
  } catch (error) {
    writeDiagnosticLog(console.warn, 'browser', 'webauthn_configuration_skipped', {
      code: diagnosticErrorCode(error)
    })
  }
}

export function attachWebAuthnSessionHandlers(
  browserSession: Session,
  getMainWindow: () => BrowserWindow | null
): void {
  if (process.platform !== 'darwin') return

  browserSession.on('select-webauthn-account', (event, details, callback) => {
    event.preventDefault()
    if (details.accounts.length === 0) {
      callback(null)
      return
    }
    if (details.accounts.length === 1) {
      callback(details.accounts[0]!.credentialId)
      return
    }

    const labels = details.accounts.map(
      (account) => account.displayName || account.name || account.credentialId.slice(0, 12)
    )
    const buttons = ['Cancel', ...labels]
    const win = getMainWindow()
    const options: Electron.MessageBoxOptions = {
      type: 'question',
      title: 'Select Passkey Account',
      message: `Choose a passkey for ${details.relyingPartyId}`,
      buttons,
      cancelId: 0,
      defaultId: 1
    }
    const prompt = win ? dialog.showMessageBox(win, options) : dialog.showMessageBox(options)
    void prompt
      .then(({ response }) => {
        if (response <= 0) {
          callback(null)
          return
        }
        callback(details.accounts[response - 1]?.credentialId ?? null)
      })
      .catch(() => callback(null))
  })
}
