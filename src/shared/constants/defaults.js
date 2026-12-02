import { a as ShowType } from "./showType.js";
import { VI as ServiceId } from "./services.js";
import { $, T as contextMenuActionList } from "./contextMenuActions.js";
import {
  DEFAULT_CLASSROOM_BATCH_MAX_CHARS,
  DEFAULT_CLASSROOM_BATCH_MAX_CUES,
} from "../classroomSections.js";
import {
  DEFAULT_OFFICIAL_LLM_MAX_CONCURRENCY,
  OFFICIAL_LLM_BASE_URL,
} from "../openaiUtils.js";
import {
  detectDefaultUiLocale,
  getDefaultTargetLanguagesForLocale,
} from "../i18n/locales.js";

const initialUiLocale = detectDefaultUiLocale();
const initialTargetLangs = getDefaultTargetLanguagesForLocale(initialUiLocale);

const defaultOptions = {
  uiLanguage: initialUiLocale,
  onboardingCompleted: false,
  multiClick: "close",
  button: true,
  buttonAutoClose: true,
  buttonHover: false,
  buttonOffsetTop: 0,
  buttonOffsetLeft: 0,
  closeAfterMove: false,
  charsLimit: 0,
  disableInTextarea: false,
  domainBlackList: [],
  domainWhiteList: [],
  textList: [
    {
      name: "忽略中文",
      readonly: true,
      enabled: false,
      value: "[\\u4e00-\\u9fa5]",
      description: "如果划选的文本当中包含中文，则不显示翻译按钮或翻译结果。",
    },
    {
      name: "忽略字符",
      readonly: true,
      enabled: true,
      value: "^[\\s.\\-0-9()•+]+$",
      description:
        "如果划选的文本全部都是由数字、点、括号、空格、横线、加号和圆点（即 •，多用于密码框）组成的，则不显示翻译按钮或翻译结果。",
    },
  ],
  placement: "bottom",
  pin: false,
  pinAfterDrag: false,
  pinPos: null,
  pinEnhance: true,
  darkMode: "system",
  width: 290,
  source: "",
  destination: initialTargetLangs.destination,
  secondDestination: initialTargetLangs.secondDestination,
  secondDestinationLatestSource: false,
  autoPlay: false,
  autoCopy: false,
  selectedAPIs: ["Microsoft", "GoogleWeb"],
  collapsedAPIs: [],
  recentUseLangFrom: [""],
  recentUseLangTo: [initialTargetLangs.destination],
  tipPanelSettingsClosed: false,
  panelSize: "small",
  panelCustomStyle: "",
  sourceTransformNoBr: false,
  sourceTransformNCaml: false,
  sourceTransformNoComment: false,
  sourceLower: false,
  sourceTransformRegExps: [],
  audioVolume: 100,
  audioRate: 1,
  systemTTS: "aid",
  systemTTSAccent: {},
  systemTTSVoice: {},
  pageTrsApi: "Microsoft",
  pageTrsResultStyleId: "STYLE_LINE",
  pageTrsResultStyleMainColor: null,
  pageTrsResultStyleTextColor: null,
  pageTrsResultStyleTextSize: null,
  pageTrsResultStyleTextWeight: null,
  pageTrsResultStyleCustom: "",
  pageTrsApiOptions: [ServiceId.Google, ServiceId.Microsoft, ServiceId.OfficialLLM],
  pageTrsJumpTwo: false,
  pageTrsEditable: true,
  googleRegion: "com",
  googleMirror: "",
  googleHidePhonetic: false,
  customAPINames: [],
  contextMenus: $,
  pageTrsSource: "",
  pageTrsDest: [initialTargetLangs.destination],
  pageTrsPanelPos: "bottom-right",
  officialLLMBaseUrl: OFFICIAL_LLM_BASE_URL,
  officialLLMKey: "",
  officialLLMModel: "",
  officialLLMPrompt: "",
  officialLLMBatchEnabled: true,
  officialLLMBatchMaxBytes: 10000,
  officialLLMStreamEnabled: true,
  officialLLMMaxConcurrency: DEFAULT_OFFICIAL_LLM_MAX_CONCURRENCY,
  customOpenAIServices: [],
  bilibiliVideoIntegration: true,
  youtubeVideoIntegration: true,
  classroomBatchMaxCues: DEFAULT_CLASSROOM_BATCH_MAX_CUES,
  classroomBatchMaxChars: DEFAULT_CLASSROOM_BATCH_MAX_CHARS,
};

const secondaryOptions = {
  latestSource: "",
  pageTrsType: ShowType.both,
};

export { secondaryOptions as Ne };
export { defaultOptions as g2 };
export { contextMenuActionList as _contextMenuActions };
