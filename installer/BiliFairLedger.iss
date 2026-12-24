#define MyAppName "B站最公平抽奖系统"
#define MyAppVersion "2.1.0"
#define MyAppPublisher "wjluoxiao"
#define MyAppURL "https://github.com/wjluoxiao/BiliFairLedger"

[Setup]
AppId={{8F3C2A41-6B7E-4C19-9D2A-5E1B7C3F9A62}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL={#MyAppURL}
DefaultDirName={localappdata}\BiliFairLedger
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
SetupIconFile=icon.ico
UninstallDisplayIcon={app}\icon.ico
UninstallDisplayName={#MyAppName}
OutputDir=..\dist
OutputBaseFilename=BiliFairLedger-Setup-{#MyAppVersion}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "创建桌面快捷方式"; GroupDescription: "附加快捷方式："

[Files]
Source: "..\manifest.json"; DestDir: "{app}\extension"; Flags: ignoreversion
Source: "..\popup.html"; DestDir: "{app}\extension"; Flags: ignoreversion
Source: "..\popup.js"; DestDir: "{app}\extension"; Flags: ignoreversion
Source: "..\lottery.js"; DestDir: "{app}\extension"; Flags: ignoreversion
Source: "..\hook.js"; DestDir: "{app}\extension"; Flags: ignoreversion
Source: "..\content.js"; DestDir: "{app}\extension"; Flags: ignoreversion
Source: "..\crawl.js"; DestDir: "{app}\extension"; Flags: ignoreversion
Source: "..\background.js"; DestDir: "{app}\extension"; Flags: ignoreversion
Source: "..\icons\*"; DestDir: "{app}\extension\icons"; Flags: ignoreversion
Source: "launch.cmd"; DestDir: "{app}"; Flags: ignoreversion
Source: "icon.ico"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\README.md"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{userprograms}\{#MyAppName}\{#MyAppName}"; Filename: "{app}\launch.cmd"; IconFilename: "{app}\icon.ico"; WorkingDir: "{app}"; Flags: runminimized; Comment: "启动 {#MyAppName}（带插件的独立浏览器窗口）"
Name: "{userprograms}\{#MyAppName}\卸载 {#MyAppName}"; Filename: "{uninstallexe}"
Name: "{userdesktop}\{#MyAppName}"; Filename: "{app}\launch.cmd"; IconFilename: "{app}\icon.ico"; WorkingDir: "{app}"; Flags: runminimized; Tasks: desktopicon

[Run]
Filename: "{app}\launch.cmd"; Description: "立即启动 {#MyAppName}"; Flags: nowait postinstall skipifsilent runminimized

[UninstallDelete]
Type: filesandordirs; Name: "{app}"
