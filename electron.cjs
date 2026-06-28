const { app, BrowserWindow, Tray, Menu, ipcMain, Notification } = require('electron');
const path = require('path');
const express = require('express');

let mainWindow = null;
let tray = null;
let server = null;

// Force single instance lock
const additionalData = { myKey: 'deskright-unique-lock' };
const gotTheLock = app.requestSingleInstanceLock(additionalData);

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine, workingDirectory, additionalData) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(createWindow);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    icon: path.join(__dirname, 'logo.ico'),
    title: 'DeskRight Posture Monitor',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      // CRITICAL: Disable background throttling so camera processing runs while minimized/hidden
      backgroundThrottling: false,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  mainWindow.removeMenu();

  // Approve media access permissions automatically in Electron main process
  mainWindow.webContents.session.setPermissionRequestHandler((webContents, permission, callback) => {
    if (permission === 'media') {
      return callback(true);
    }
    callback(false);
  });

  mainWindow.webContents.session.setPermissionCheckHandler((webContents, permission, requestingOrigin) => {
    if (permission === 'media') {
      return true;
    }
    return false;
  });

  // Serve static dist files via Express to ensure local loopback secure context (camera permission granted)
  const serverApp = express();
  serverApp.use(express.static(path.join(__dirname, 'dist')));
  
  server = serverApp.listen(0, '127.0.0.1', () => {
    const port = server.address().port;
    console.log(`[DeskRight] Secure local server active on http://127.0.0.1:${port}`);
    mainWindow.loadURL(`http://127.0.0.1:${port}`).catch(err => {
      console.error('Failed to load local express server URL, falling back:', err);
      mainWindow.loadURL('http://localhost:3000');
    });
  });

  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      mainWindow.hide();
      
      if (tray) {
        tray.displayBalloon({
          title: 'DeskRight Active',
          content: 'DeskRight is running in the system tray. We will notify you of posture slouch deviations.',
          icon: path.join(__dirname, 'logo.png'),
          noSound: true,
        });
      }
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  setupTray();
}

function setupTray() {
  const iconPath = path.join(__dirname, 'logo.ico');
  tray = new Tray(iconPath);
  
  const contextMenu = Menu.buildFromTemplate([
    { 
      label: 'Show DeskRight', 
      click: () => {
        mainWindow.show();
        mainWindow.focus();
      } 
    },
    { type: 'separator' },
    { 
      label: 'Diagnostics Console', 
      click: () => {
        mainWindow.show();
        mainWindow.focus();
        mainWindow.webContents.executeJavaScript("window.dispatchEvent(new CustomEvent('change-tab', { detail: 'monitor' }))").catch(err => console.log(err));
      } 
    },
    { 
      label: 'Spine Analytics', 
      click: () => {
        mainWindow.show();
        mainWindow.focus();
        mainWindow.webContents.executeJavaScript("window.dispatchEvent(new CustomEvent('change-tab', { detail: 'analytics' }))").catch(err => console.log(err));
      } 
    },
    { type: 'separator' },
    { 
      label: 'Quit', 
      click: () => {
        app.isQuitting = true;
        app.quit();
      } 
    }
  ]);

  tray.setToolTip('DeskRight Posture Monitor');
  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('will-quit', () => {
  if (server) {
    server.close();
  }
});

// Native IPC Notification Handler (always works, even when window is minimized/hidden)
ipcMain.on('trigger-notification', (event, { title, body }) => {
  if (Notification.isSupported()) {
    const notification = new Notification({
      title: title,
      body: body,
      icon: path.join(__dirname, 'logo.png'),
      silent: true // Audio chiming is handled by the React app
    });
    notification.show();
    
    // Restore window on notification click
    notification.on('click', () => {
      if (mainWindow) {
        mainWindow.show();
        mainWindow.focus();
      }
    });
  }
});
