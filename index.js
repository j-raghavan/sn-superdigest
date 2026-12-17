import {AppRegistry, Image} from 'react-native';
import {PluginManager} from 'sn-plugin-lib';
import App from './App';
import {name as appName} from './app.json';
import {BUTTON_ID_HOME} from './src/domain/entryPoints';
import {requestFileAccess} from './src/infrastructure/filePermissions';

// SuperDigest opens from the NOTE and DOC sidebars into a full-screen browser
// over the digest collection. File access (read a Digest backup, write exports,
// manage its own folder) is declared in PluginConfig.json and asked for as soon
// as the plugin loads, since declaration alone leaves hasPermission at 0.
// See src/infrastructure/filePermissions.ts.

const BUTTON_TYPE_SIDEBAR = 1;
const SHOW_TYPE_WITH_UI = 1;
// regionType 3 = "Fullscreen display, won't dismiss" (NativePluginManager.d.ts).
// SuperDigest opens a persistent full-screen browser over the digest
// collection, the same as sn-canvas, not a dismissable popup. Omit this and the
// host defaults regionType to 0 (no show), so the sidebar entry opens nothing.
const REGION_TYPE_FULLSCREEN_PERSISTENT = 3;

AppRegistry.registerComponent(appName, () => App);

PluginManager.init();
requestFileAccess();

const icon = Image.resolveAssetSource(require('./assets/icon.png')).uri;

PluginManager.registerButton(BUTTON_TYPE_SIDEBAR, ['NOTE', 'DOC'], {
  id: BUTTON_ID_HOME,
  name: 'SuperDigest',
  icon,
  showType: SHOW_TYPE_WITH_UI,
  regionType: REGION_TYPE_FULLSCREEN_PERSISTENT,
});
