#define MyAppName "B站最公平抽奖系统"
#define MyAppVersion "2.1.1"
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

[Code]
var
  BrowserPage: TInputOptionWizardPage;
  BrowserPaths: TArrayOfString;

function FirstFile(const A, B, C: String): String;
begin
  Result := '';
  if FileExists(A) then Result := A
  else if FileExists(B) then Result := B
  else if FileExists(C) then Result := C;
end;

function FindChrome(): String;
begin
  Result := FirstFile(
    ExpandConstant('{pf64}\Google\Chrome\Application\chrome.exe'),
    ExpandConstant('{pf32}\Google\Chrome\Application\chrome.exe'),
    ExpandConstant('{localappdata}\Google\Chrome\Application\chrome.exe'));
end;

function FindEdge(): String;
begin
  Result := FirstFile(
    ExpandConstant('{pf32}\Microsoft\Edge\Application\msedge.exe'),
    ExpandConstant('{pf64}\Microsoft\Edge\Application\msedge.exe'),
    ExpandConstant('{localappdata}\Microsoft\Edge\Application\msedge.exe'));
end;

function FindBrave(): String;
begin
  Result := FirstFile(
    ExpandConstant('{pf64}\BraveSoftware\Brave-Browser\Application\brave.exe'),
    ExpandConstant('{pf32}\BraveSoftware\Brave-Browser\Application\brave.exe'),
    ExpandConstant('{localappdata}\BraveSoftware\Brave-Browser\Application\brave.exe'));
end;

procedure AddBrowser(const Name, Path: String);
var
  n: Integer;
begin
  if Path = '' then exit;
  n := GetArrayLength(BrowserPaths);
  SetArrayLength(BrowserPaths, n + 1);
  BrowserPaths[n] := Path;
  BrowserPage.Add(Name);
end;

procedure InitializeWizard();
begin
  BrowserPage := CreateInputOptionPage(wpSelectTasks,
    '选择浏览器',
    '用哪个浏览器来运行这个插件？',
    '插件文件统一安装到下面的目录，启动时会用这里选中的浏览器打开一个带插件的独立窗口。' +
    '选错了也没关系：安装后改目录里的 browser.txt 即可，留空则自动选择。',
    False, False);

  SetArrayLength(BrowserPaths, 1);
  BrowserPaths[0] := '';
  BrowserPage.Add('自动选择（优先 Chrome，其次 Edge / Brave）');

  AddBrowser('Google Chrome', FindChrome());
  AddBrowser('Microsoft Edge', FindEdge());
  AddBrowser('Brave Browser', FindBrave());

  BrowserPage.Values[0] := True;
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  idx: Integer;
  path: String;
begin
  if CurStep = ssPostInstall then
  begin
    idx := BrowserPage.SelectedValueIndex;
    path := '';
    if (idx > 0) and (idx < GetArrayLength(BrowserPaths)) then
      path := BrowserPaths[idx];
    SaveStringToFile(ExpandConstant('{app}\browser.txt'), path, False);
  end;
end;
