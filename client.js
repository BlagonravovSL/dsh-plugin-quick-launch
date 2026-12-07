/**
 * Client half of the quick-launch bundle.
 *
 * Registers two things, the same way the shipped Plugins page does:
 *   - a `main` keyed-slot entry (the page itself, id `quick-launch`)
 *   - a `sidebar.panellist` row (the tab in the left navigation)
 *
 * The page reads the Host route on mount; the JSON file stays the single source
 * of truth, so editing it needs no rebuild. Built-in buttons arrive with
 * `labelKey` and are translated here, which is why the interface language and
 * the button language never disagree.
 *
 * Language: "Auto" follows the DSH interface language through `ctx.locale`; the
 * header selector overrides it per browser and is remembered in localStorage.
 *
 * Editing: the pencil opens an editor for the very same file — add, change,
 * delete and drag rows to reorder — and Save writes it back through the Host.
 */
window.__ModuleLoader__.load({
  id: 'dsh-plugin-quick-launch',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const NS = 'quickLaunch';
    const PANEL_ID = 'quick-launch';
    const LANGUAGE_KEY = 'quickLaunch.language';

    const DICT = {
      ru: {
        panel: 'Быстрый запуск',
        title: 'Быстрый запуск',
        hint: 'Кнопки берутся из файла. Добавьте элемент в items — и он появится здесь после «Обновить».',
        refresh: 'Обновить',
        loading: 'Загрузка…',
        empty: 'Список пуст. Добавьте элементы в файл или нажмите «Изменить».',
        failed: 'Не удалось запустить',
        source: 'Источник',
        log: 'Журнал',
        platform: 'Платформа',
        platformUnknown: 'неизвестно',
        sourceBuiltin: 'встроенные',
        defaults: 'Показаны встроенные кнопки для этой платформы',
        warnings: 'Замечания к файлу',
        busy: 'уже выполняется',
        confirmService: 'Изменить состояние службы?',
        confirmGrant: 'Запросить у Windows права на управление службами? Появится окно UAC.',
        stopping: 'Останавливаю',
        starting: 'Запускаю',
        stateRunning: 'работает',
        stateStopped: 'остановлена',
        statePaused: 'пауза',
        statePending: 'переход…',
        stateMissing: 'не найдена',
        stateUnknown: 'состояние неизвестно',
        actionStart: 'включить',
        actionStop: 'выключить',
        waiting: 'ожидаю подтверждение',
        noChange: 'состояние не изменилось — проверьте UAC и журнал плагина',
        grantRequested: 'Запрос UAC отправлен. Подтвердите окно Windows, затем «Обновить». Если окно не появилось — проверьте журнал плагина',
        grantHint: 'нужен UAC один раз',
        language: 'Язык',
        languageAuto: 'Авто (язык DSH)',
        edit: 'Изменить',
        add: 'Добавить кнопку',
        save: 'Сохранить',
        saving: 'Сохраняю…',
        cancel: 'Отмена',
        delete: 'Удалить',
        saved: 'Сохранено в файл кнопок',
        editorHint: 'Перетащите строку за ⠿, чтобы изменить порядок. Пустой список скрывает все кнопки.',
        dragHint: 'перетащите, чтобы изменить порядок',
        rowLabel: 'Подпись',
        rowCommand: 'Команда',
        rowService: 'Имя службы',
        rowIcon: 'Значок',
        kind: 'Тип',
        kindCommand: 'Команда',
        kindService: 'Служба (Windows)',
        kindGrant: 'Права на службы (Windows)',
        invalidId: 'У каждой кнопки должен быть идентификатор',
        restore: 'Вернуть стандартные',
        restored: 'Недостающие стандартные кнопки добавлены',
        restoredNone: 'Все стандартные кнопки уже на месте',
        builtinTag: 'встроенная',
        commandHint: 'Поле «Команда» — строка запуска без оболочки: первое слово это программа, остальные — аргументы. Путь с пробелами берите в кавычки, например "C:\\Program Files\\App\\app.exe" --flag. Подойдёт и ссылка (ms-settings:) или файл с ассоциацией.',
        itemExplorer: 'Проводник',
        itemTaskschd: 'Планировщик заданий',
        itemServices: 'Службы',
        itemTaskmgr: 'Диспетчер задач',
        itemSettings: 'Параметры',
        itemNotepad: 'Блокнот',
        itemDevmgmt: 'Диспетчер устройств',
        itemControl: 'Панель управления',
        iconPick: 'Выбрать значок',
        iconClear: 'Без значка',
        iconCustom: 'Свой',
        iconUpload: 'Своя картинка…',
        iconTooBig: 'Картинка больше 128 КБ',
        useBuiltinLabel: 'Вернуть стандартную подпись (переводится)',
        itemFinder: 'Finder',
        itemTerminal: 'Терминал',
        itemActivity: 'Мониторинг системы',
        itemConsole: 'Консоль',
        itemFiles: 'Файлы',
        itemMonitor: 'Системный монитор',
        itemEditor: 'Текстовый редактор',
      },
      en: {
        panel: 'Quick launch',
        title: 'Quick launch',
        hint: 'Buttons come from a file. Add an item to items and press Refresh.',
        refresh: 'Refresh',
        loading: 'Loading…',
        empty: 'The list is empty. Add items to the file or press Edit.',
        failed: 'Failed to run',
        source: 'Source',
        log: 'Log',
        platform: 'Platform',
        platformUnknown: 'unknown',
        sourceBuiltin: 'built-in',
        defaults: 'Built-in buttons for this platform are shown',
        warnings: 'File warnings',
        busy: 'already running',
        confirmService: 'Change this service state?',
        confirmGrant: 'Ask Windows for permission to control services? A UAC prompt appears.',
        stopping: 'Stopping',
        starting: 'Starting',
        stateRunning: 'running',
        stateStopped: 'stopped',
        statePaused: 'paused',
        statePending: 'transition…',
        stateMissing: 'not found',
        stateUnknown: 'state unknown',
        actionStart: 'start',
        actionStop: 'stop',
        waiting: 'waiting for confirmation',
        noChange: 'state unchanged — check UAC and the plugin log',
        grantRequested: 'Request sent: confirm UAC, then press Refresh',
        grantHint: 'needs UAC once',
        language: 'Language',
        languageAuto: 'Auto (DSH language)',
        edit: 'Edit',
        add: 'Add button',
        save: 'Save',
        saving: 'Saving…',
        cancel: 'Cancel',
        delete: 'Delete',
        saved: 'Saved to the button file',
        editorHint: 'Drag a row by ⠿ to reorder. An empty list hides every button.',
        dragHint: 'drag to reorder',
        rowLabel: 'Label',
        rowCommand: 'Command',
        rowService: 'Service name',
        rowIcon: 'Icon',
        kind: 'Kind',
        kindCommand: 'Command',
        kindService: 'Service (Windows)',
        kindGrant: 'Service rights (Windows)',
        invalidId: 'Every button needs an identifier',
        restore: 'Restore defaults',
        restored: 'Missing built-in buttons were added',
        restoredNone: 'All built-in buttons are already present',
        builtinTag: 'built-in',
        commandHint: 'The command runs without a shell: the first word is the program, the rest are arguments. Quote a path with spaces, for example "C:\\Program Files\\App\\app.exe" --flag. A URI handler (ms-settings:) or an associated file also works.',
        itemExplorer: 'File explorer',
        itemTaskschd: 'Task scheduler',
        itemServices: 'Services',
        itemTaskmgr: 'Task manager',
        itemSettings: 'Settings',
        itemNotepad: 'Notepad',
        itemDevmgmt: 'Device manager',
        itemControl: 'Control panel',
        iconPick: 'Choose an icon',
        iconClear: 'No icon',
        iconCustom: 'Custom',
        iconUpload: 'Custom image…',
        iconTooBig: 'The image is larger than 128 KB',
        useBuiltinLabel: 'Use the built-in label (translated)',
        itemFinder: 'Finder',
        itemTerminal: 'Terminal',
        itemActivity: 'Activity monitor',
        itemConsole: 'Console',
        itemFiles: 'Files',
        itemMonitor: 'System monitor',
        itemEditor: 'Text editor',
      },
      zh: {
        panel: '快速启动',
        title: '快速启动',
        hint: '按钮来自文件。在 items 中添加一项，然后按“刷新”。',
        refresh: '刷新',
        loading: '加载中…',
        empty: '列表为空。请向文件中添加项目，或点击“编辑”。',
        failed: '启动失败',
        source: '来源',
        log: '日志',
        platform: '平台',
        platformUnknown: '未知',
        sourceBuiltin: '内置',
        defaults: '当前显示的是此平台的内置按钮',
        warnings: '文件提示',
        busy: '正在执行',
        confirmService: '更改此服务的状态？',
        confirmGrant: '向 Windows 申请服务控制权限？将弹出 UAC 窗口。',
        stopping: '正在停止',
        starting: '正在启动',
        stateRunning: '运行中',
        stateStopped: '已停止',
        statePaused: '已暂停',
        statePending: '切换中…',
        stateMissing: '未找到',
        stateUnknown: '状态未知',
        actionStart: '启动',
        actionStop: '停止',
        waiting: '等待确认',
        noChange: '状态未改变 — 请检查 UAC 和插件日志',
        grantRequested: '已发送 UAC 请求。请在 Windows 窗口中确认，然后按“刷新”。若未出现窗口，请查看插件日志',
        grantHint: '需要一次 UAC',
        language: '语言',
        languageAuto: '自动（跟随 DSH）',
        edit: '编辑',
        add: '添加按钮',
        save: '保存',
        saving: '保存中…',
        cancel: '取消',
        delete: '删除',
        saved: '已保存到按钮文件',
        editorHint: '拖动 ⠿ 可调整顺序。空列表会隐藏所有按钮。',
        dragHint: '拖动以调整顺序',
        rowLabel: '标签',
        rowCommand: '命令',
        rowService: '服务名称',
        rowIcon: '图标',
        kind: '类型',
        kindCommand: '命令',
        kindService: '服务（Windows）',
        kindGrant: '服务权限（Windows）',
        invalidId: '每个按钮都需要标识符',
        restore: '恢复默认按钮',
        restored: '已补回缺失的内置按钮',
        restoredNone: '内置按钮已全部存在',
        builtinTag: '内置',
        commandHint: '该命令不经 shell 执行：第一个词是程序，其余是参数。含空格的路径请加引号，例如 "C:\\Program Files\\App\\app.exe" --flag。也可填写协议链接（ms-settings:）或已关联的文件。',
        itemExplorer: '文件资源管理器',
        itemTaskschd: '任务计划程序',
        itemServices: '服务',
        itemTaskmgr: '任务管理器',
        itemSettings: '设置',
        itemNotepad: '记事本',
        itemDevmgmt: '设备管理器',
        itemControl: '控制面板',
        iconPick: '选择图标',
        iconClear: '不使用图标',
        iconCustom: '自定义',
        iconUpload: '自定义图片…',
        iconTooBig: '图片超过 128 KB',
        useBuiltinLabel: '恢复内置标签（可翻译）',
        itemFinder: '访达',
        itemTerminal: '终端',
        itemActivity: '活动监视器',
        itemConsole: '控制台',
        itemFiles: '文件',
        itemMonitor: '系统监视器',
        itemEditor: '文本编辑器',
      },
    };

    function readPreferredLanguage() {
      try {
        const value = window.localStorage.getItem(LANGUAGE_KEY);
        return value === 'ru' || value === 'en' || value === 'zh' ? value : 'auto';
      } catch {
        return 'auto';
      }
    }

    function writePreferredLanguage(value) {
      try {
        window.localStorage.setItem(LANGUAGE_KEY, value);
      } catch {
        // A read-only storage must not break the page.
      }
    }

    const rowStyle = {
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      width: '100%',
      padding: '14px 16px',
      borderRadius: '10px',
      border: '1px solid rgba(128, 128, 128, 0.28)',
      background: 'rgba(128, 128, 128, 0.06)',
      color: 'inherit',
      font: 'inherit',
      fontSize: '14px',
      textAlign: 'left',
      cursor: 'pointer',
    };

    const inputStyle = {
      padding: '7px 9px',
      borderRadius: '7px',
      border: '1px solid rgba(128, 128, 128, 0.35)',
      background: 'transparent',
      color: 'inherit',
      font: 'inherit',
      fontSize: '13px',
      minWidth: '0',
    };

    const iconStyle = { fontSize: '18px', lineHeight: '20px', width: '22px', textAlign: 'center', flex: '0 0 auto' };
    const labelStyle = { flex: '1 1 auto', minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };

    /** A small curated palette; the custom field still accepts any character. */
    const EMOJI = [
      '📁', '📂', '🗂', '📄', '📝', '🗒', '📚', '🧾', '💾', '🗄',
      '🖥', '💻', '⌨', '🖱', '🖨', '📊', '📈', '🗓', '⏰', '🔔',
      '⚙', '🛠', '🔧', '🔌', '🎛', '🔐', '🔑', '🧩', '🧪', '🧰',
      '🚀', '▶', '⏹', '⏸', '🔍', '🌐', '🖼', '🎬', '🎵', '📷',
      '🎤', '🧭', '📌', '📎', '✂', '🧹', '🗑', '✅', '❓', '⭐',
    ];

    function QuickLaunchIcon() {
      return h(
        'svg',
        { viewBox: '0 0 16 16', width: 16, height: 16, 'aria-hidden': true, style: { display: 'block' } },
        h('path', { d: 'M9.4 1.2 3.6 9h3.2l-.9 5.8L12.4 7H9.1l.3-5.8Z', fill: 'currentColor' }),
      );
    }

    function QuickLaunchPage(props) {
      const baseT = props && typeof props.t === 'function' ? props.t : null;
      const [language, setLanguage] = React.useState(readPreferredLanguage);
      const [state, setState] = React.useState({
        loading: true,
        file: '',
        log: '',
        platform: '',
        capabilities: {},
        refreshSeconds: 0,
        defaults: false,
        error: null,
        warnings: [],
        items: [],
        preset: [],
      });
      const [editor, setEditor] = React.useState(null);
      const [dragFrom, setDragFrom] = React.useState(null);
      const [dragOver, setDragOver] = React.useState(null);
      const [iconPickerFor, setIconPickerFor] = React.useState(null);
      const [busy, setBusy] = React.useState(null);
      const [saving, setSaving] = React.useState(false);
      const [notice, setNotice] = React.useState(null);
      const [saveError, setSaveError] = React.useState(null);

      const dict = language === 'auto' ? null : DICT[language];
      const t = (key) => {
        if (dict && dict[key] !== undefined) return dict[key];
        if (baseT) {
          const value = baseT(key);
          if (typeof value === 'string' && value !== key) return value;
        }
        return DICT.en[key] !== undefined ? DICT.en[key] : key;
      };

      const changeLanguage = (value) => {
        setLanguage(value);
        writePreferredLanguage(value);
      };

      const load = React.useCallback(async () => {
        setState((prev) => ({ ...prev, loading: true }));
        try {
          const response = await fetch('/quick-launch/items', { cache: 'no-store' });
          if (!response.ok) throw new Error('HTTP ' + response.status);
          const data = await response.json();
          setState({
            loading: false,
            file: typeof data.file === 'string' ? data.file : '',
            log: typeof data.log === 'string' ? data.log : '',
            platform: typeof data.platform === 'string' ? data.platform : '',
            capabilities: data.capabilities && typeof data.capabilities === 'object' ? data.capabilities : {},
            refreshSeconds: Number.isFinite(data.refreshSeconds) ? data.refreshSeconds : 0,
            defaults: data.defaults === true,
            error: typeof data.error === 'string' ? data.error : null,
            warnings: Array.isArray(data.warnings) ? data.warnings : [],
            items: Array.isArray(data.items) ? data.items : [],
            preset: Array.isArray(data.preset) ? data.preset : [],
          });
        } catch (error) {
          setState({
            loading: false,
            file: '',
            log: '',
            platform: '',
            capabilities: {},
            refreshSeconds: 0,
            defaults: false,
            error: String(error?.message ?? error),
            warnings: [],
            items: [],
            preset: [],
          });
        }
      }, []);

      React.useEffect(() => {
        load();
      }, [load]);

      React.useEffect(() => {
        if (!(state.refreshSeconds > 0)) return undefined;
        const timer = setInterval(load, state.refreshSeconds * 1000);
        return () => clearInterval(timer);
      }, [state.refreshSeconds, load]);

      const labelOf = (item) => item.label || (item.labelKey ? t(item.labelKey) : '') || item.id;

      /** `process.platform` ids are not human names; proper nouns stay untranslated. */
      const platformLabel = (id) => {
        if (id === 'win32') return 'Windows';
        if (id === 'darwin') return 'macOS';
        if (id === 'linux') return 'Linux';
        return id || t('platformUnknown');
      };

      const sourceLabel = () =>
        state.defaults ? t('sourceBuiltin') + ' — ' + (state.file || '') : state.file || '';

      const iconNode = (item, size) => {
        if (typeof item.iconData === 'string' && item.iconData.length > 0) {
          return h('img', {
            src: item.iconData,
            alt: '',
            style: { width: size + 'px', height: size + 'px', objectFit: 'contain', display: 'block' },
          });
        }
        return h(
          'span',
          {
            style: {
              fontSize: Math.max(12, size - 2) + 'px',
              lineHeight: size + 'px',
              textAlign: 'center',
              display: 'inline-block',
              width: size + 'px',
            },
          },
          item.icon || '▶',
        );
      };

      const presetById = {};
      for (const entry of state.preset || []) presetById[entry.id] = entry;

      const startEditing = () => {
        setEditor({
          items: state.items.map((item) => {
            const text = item.label || (item.labelKey ? t(item.labelKey) : item.id);
            return {
              id: item.id,
              labelKey: item.labelKey,
              originalLabel: text,
              label: text,
              icon: item.icon || '',
              iconData: item.iconData || '',
              kind: item.kind || 'command',
              command: item.command || '',
              service: item.service || '',
              builtin: item.builtin === true,
            };
          }),
        });
        setSaveError(null);
        setNotice(null);
      };

      const updateItem = (index, patch) => {
        setEditor((prev) => {
          if (!prev) return prev;
          return { items: prev.items.map((item, position) => (position === index ? { ...item, ...patch } : item)) };
        });
      };

      const addItem = () => {
        setEditor((prev) => {
          if (!prev) return prev;
          return {
            items: [
              ...prev.items,
              { id: 'item-' + Date.now(), label: '', icon: '', kind: 'command', command: '', service: '', builtin: false },
            ],
          };
        });
      };

      const removeItem = (index) => {
        setEditor((prev) => (prev ? { items: prev.items.filter((_, position) => position !== index) } : prev));
      };

      const moveItem = (from, to) => {
        setEditor((prev) => {
          if (!prev) return prev;
          if (!Number.isInteger(from) || !Number.isInteger(to)) return prev;
          if (from < 0 || to < 0 || from >= prev.items.length || from === to) return prev;
          const items = prev.items.slice();
          const [moved] = items.splice(from, 1);
          items.splice(to, 0, moved);
          return { items };
        });
      };

      const restoreDefaults = () => {
        if (!editor) return;
        const existing = new Set(editor.items.map((entry) => entry.id));
        const additions = (state.preset || [])
          .filter((entry) => !existing.has(entry.id))
          .map((entry) => {
            const text = entry.label || (entry.labelKey ? t(entry.labelKey) : entry.id);
            return {
              id: entry.id,
              labelKey: entry.labelKey,
              originalLabel: text,
              label: text,
              icon: entry.icon || '',
              iconData: entry.iconData || '',
              kind: entry.kind || 'command',
              command: entry.command || '',
              service: entry.service || '',
              builtin: true,
            };
          });
        if (additions.length > 0) {
          setEditor((prev) => (prev ? { items: [...prev.items, ...additions] } : prev));
        }
        setNotice({ kind: 'ok', text: additions.length > 0 ? t('restored') : t('restoredNone') });
      };

      const save = async () => {
        if (!editor || saving) return;
        const payload = [];
        for (const item of editor.items) {
          const id = String(item.id || '').trim();
          if (id.length === 0) {
            setSaveError(t('invalidId'));
            return;
          }
          const entry = { id };
          if (item.builtin === true) entry.builtin = true;
          const label = String(item.label || '').trim();
          const keepsBuiltinLabel =
            typeof item.labelKey === 'string' && item.labelKey.length > 0 && label === String(item.originalLabel || '').trim();
          if (keepsBuiltinLabel) entry.labelKey = item.labelKey;
          else if (label.length > 0) entry.label = label;
          const icon = String(item.icon || '').trim();
          if (icon.length > 0) entry.icon = icon;
          if (typeof item.iconData === 'string' && item.iconData.length > 0) entry.iconData = item.iconData;
          if (item.kind === 'service') {
            entry.kind = 'service';
            entry.service = String(item.service || '').trim();
          } else if (item.kind === 'grant') {
            entry.kind = 'grant';
          } else {
            entry.command = String(item.command || '').trim();
          }
          payload.push(entry);
        }
        setSaving(true);
        setSaveError(null);
        try {
          const response = await fetch('/quick-launch/items', {
            method: 'PUT',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ items: payload }),
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok || data.ok !== true) throw new Error(data.error || 'HTTP ' + response.status);
          setEditor(null);
          setNotice({ kind: 'ok', text: t('saved') });
          await load();
        } catch (error) {
          setSaveError(String(error?.message ?? error));
        } finally {
          setSaving(false);
        }
      };

      const run = async (item) => {
        if (busy !== null) return;
        if (item.danger === true) {
          const question = item.kind === 'grant' ? t('confirmGrant') : t('confirmService');
          if (typeof window.confirm === 'function' && !window.confirm(question)) return;
        }
        setBusy(item.id);
        setNotice(null);
        try {
          const response = await fetch('/quick-launch/run', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ id: item.id }),
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok || data.ok !== true) throw new Error(data.error || 'HTTP ' + response.status);

          if (data.services) {
            setNotice({ kind: 'ok', text: t('grantRequested') });
            return;
          }
          if (data.action) {
            const expected = data.action === 'stop' ? 'stopped' : 'running';
            setNotice({ kind: 'ok', text: t('waiting') + ' — ' + labelOf(item) });
            for (let attempt = 0; attempt < 10; attempt += 1) {
              await new Promise((resolve) => setTimeout(resolve, 2000));
              const poll = await fetch('/quick-launch/items', { cache: 'no-store' })
                .then((entry) => entry.json())
                .catch(() => null);
              if (poll === null) continue;
              const items = Array.isArray(poll.items) ? poll.items : [];
              setState((prev) => ({ ...prev, items, file: poll.file || prev.file }));
              const current = items.find((entry) => entry.id === item.id);
              if (current && current.state === expected) {
                setNotice({
                  kind: 'ok',
                  text: labelOf(item) + ': ' + (expected === 'stopped' ? t('stateStopped') : t('stateRunning')),
                });
                return;
              }
            }
            setNotice({ kind: 'error', text: t('noChange') });
            return;
          }
          setNotice({ kind: 'ok', text: labelOf(item) });
          await load();
        } catch (error) {
          setNotice({ kind: 'error', text: t('failed') + ': ' + String(error?.message ?? error) });
        } finally {
          setBusy(null);
        }
      };

      const buttonStyle = {
        flex: '0 0 auto',
        padding: '8px 14px',
        borderRadius: '8px',
        border: '1px solid rgba(128, 128, 128, 0.28)',
        background: 'transparent',
        color: 'inherit',
        font: 'inherit',
        fontSize: '13px',
        cursor: 'pointer',
      };
      const primaryStyle = { ...buttonStyle, borderColor: 'rgba(64, 160, 96, 0.6)' };

      const headerControls = editor
        ? [
            h('button', { key: 'add', type: 'button', onClick: addItem, style: buttonStyle }, '+ ' + t('add')),
            h('button', { key: 'restore', type: 'button', onClick: restoreDefaults, style: buttonStyle }, '↺ ' + t('restore')),
            h('button', { key: 'save', type: 'button', onClick: save, disabled: saving, style: primaryStyle }, saving ? t('saving') : t('save')),
            h(
              'button',
              { key: 'cancel', type: 'button', onClick: () => { setEditor(null); setSaveError(null); }, style: buttonStyle },
              t('cancel'),
            ),
          ]
        : [
            h('button', { key: 'edit', type: 'button', onClick: startEditing, style: buttonStyle }, '✎ ' + t('edit')),
            h('button', { key: 'refresh', type: 'button', onClick: load, style: buttonStyle }, t('refresh')),
          ];

      const languageSelect = h(
        'label',
        { style: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', opacity: 0.85 } },
        h('span', null, t('language')),
        h(
          'select',
          {
            value: language,
            onChange: (event) => changeLanguage(event.target.value),
            style: { ...inputStyle, padding: '6px 8px' },
            title: t('languageAuto'),
          },
          h('option', { value: 'auto' }, t('languageAuto')),
          h('option', { value: 'ru' }, 'Русский'),
          h('option', { value: 'en' }, 'English'),
          h('option', { value: 'zh' }, '中文'),
        ),
      );

      const header = h(
        'div',
        { style: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' } },
        h(
          'div',
          { style: { minWidth: '240px' } },
          h('div', { style: { fontSize: '20px', fontWeight: 600, letterSpacing: '-0.01em' } }, t('title')),
          h('div', { style: { marginTop: '6px', fontSize: '13px', opacity: 0.72, maxWidth: '720px', lineHeight: 1.5 } }, t('hint')),
        ),
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' } }, languageSelect, headerControls),
      );

      const banners = [];
      if (editor) {
        banners.push(h('div', { key: 'editor', style: { fontSize: '13px', opacity: 0.75 } }, t('editorHint')));
      }
      if (state.defaults && !editor) {
        banners.push(h('div', { key: 'defaults', style: { fontSize: '13px', opacity: 0.75 } }, t('defaults')));
      }
      if (state.error !== null) {
        banners.push(h('div', { key: 'error', role: 'alert', style: { fontSize: '13px', color: '#c05050' } }, state.error));
      }
      if (state.warnings.length > 0) {
        banners.push(
          h('div', { key: 'warnings', style: { fontSize: '13px', opacity: 0.75 } }, t('warnings') + ': ' + state.warnings.join('; ')),
        );
      }
      if (saveError !== null) {
        banners.push(h('div', { key: 'saveError', role: 'alert', style: { fontSize: '13px', color: '#c05050' } }, saveError));
      }

      let body;
      if (state.loading && !editor) {
        body = h('div', { style: { padding: '24px 0', opacity: 0.7 } }, t('loading'));
      } else if (editor) {
        body = h(
          'div',
          { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
          editor.items.length === 0
            ? h('div', { style: { padding: '12px 0', opacity: 0.7 } }, t('empty'))
            : editor.items.map((item, index) =>
                h(
                  'div',
                  {
                    key: item.id + '-' + index,
                    onDragOver: (event) => {
                      if (event.preventDefault) event.preventDefault();
                      setDragOver(index);
                    },
                    onDrop: (event) => {
                      if (event.preventDefault) event.preventDefault();
                      let from = dragFrom;
                      if (!Number.isInteger(from) && event.dataTransfer) {
                        try {
                          from = Number(event.dataTransfer.getData('text/plain'));
                        } catch {}
                      }
                      moveItem(from, index);
                      setDragFrom(null);
                      setDragOver(null);
                    },
                    style: {
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border:
                        dragOver === index
                          ? '1px solid rgba(64, 160, 96, 0.7)'
                          : '1px solid rgba(128, 128, 128, 0.28)',
                      background: dragFrom === index ? 'rgba(128, 128, 128, 0.12)' : 'rgba(128, 128, 128, 0.05)',
                    },
                  },
                  h(
                    'div',
                    { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
                    h(
                      'span',
                      {
                        draggable: true,
                        title: t('dragHint'),
                        onDragStart: (event) => {
                          setDragFrom(index);
                          if (event.dataTransfer) {
                            event.dataTransfer.effectAllowed = 'move';
                            try {
                              event.dataTransfer.setData('text/plain', String(index));
                            } catch {}
                          }
                        },
                        onDragEnd: () => {
                          setDragFrom(null);
                          setDragOver(null);
                        },
                        style: { opacity: 0.5, cursor: 'grab', padding: '0 2px' },
                      },
                      '⠿',
                    ),
                    h(
                      'button',
                      {
                        type: 'button',
                        title: t('iconPick'),
                        'aria-label': t('iconPick'),
                        onClick: () => setIconPickerFor(iconPickerFor === index ? null : index),
                        style: { ...buttonStyle, width: '40px', padding: '6px 0', textAlign: 'center', fontSize: '16px' },
                      },
                      item.icon || item.iconData ? iconNode(item, 18) : '▢',
                    ),
                    h('input', {
                      value: item.label,
                      onInput: (event) => updateItem(index, { label: event.target.value }),
                      placeholder: t('rowLabel'),
                      style: { ...inputStyle, flex: '1 1 auto' },
                      'aria-label': t('rowLabel'),
                    }),
                    item.builtin
                      ? h(
                          'span',
                          {
                            title: t('builtinTag'),
                            style: {
                              fontSize: '11px',
                              opacity: 0.6,
                              border: '1px solid rgba(128, 128, 128, 0.35)',
                              borderRadius: '999px',
                              padding: '1px 7px',
                              flex: '0 0 auto',
                              whiteSpace: 'nowrap',
                            },
                          },
                          t('builtinTag'),
                        )
                      : null,
                    presetById[item.id] && !item.labelKey
                      ? h(
                          'button',
                          {
                            type: 'button',
                            title: t('useBuiltinLabel'),
                            'aria-label': t('useBuiltinLabel'),
                            onClick: () => {
                              const preset = presetById[item.id];
                              if (!preset || !preset.labelKey) return;
                              const text = t(preset.labelKey);
                              updateItem(index, { labelKey: preset.labelKey, originalLabel: text, label: text, builtin: true });
                            },
                            style: { ...buttonStyle, padding: '6px 8px' },
                          },
                          '↺',
                        )
                      : null,
                    h(
                      'select',
                      {
                        value: item.kind,
                        onChange: (event) => updateItem(index, { kind: event.target.value }),
                        style: { ...inputStyle, flex: '0 0 auto' },
                        'aria-label': t('kind'),
                      },
                      h('option', { value: 'command' }, t('kindCommand')),
                      state.capabilities.services ? h('option', { value: 'service' }, t('kindService')) : null,
                      state.capabilities.grant ? h('option', { value: 'grant' }, t('kindGrant')) : null,
                    ),
                    h(
                      'button',
                      {
                        type: 'button',
                        onClick: () => removeItem(index),
                        title: t('delete'),
                        style: { ...buttonStyle, padding: '6px 10px' },
                      },
                      '✕',
                    ),
                  ),
                  item.kind === 'service'
                    ? h('input', {
                        value: item.service,
                        onInput: (event) => updateItem(index, { service: event.target.value }),
                        placeholder: t('rowService'),
                        style: { ...inputStyle, width: '100%' },
                        'aria-label': t('rowService'),
                      })
                    : item.kind === 'grant'
                      ? null
                      : h('input', {
                          value: item.command,
                          onInput: (event) => updateItem(index, { command: event.target.value }),
                          placeholder: '"C:\\Program Files\\App\\app.exe" --flag',
                          style: { ...inputStyle, width: '100%' },
                          'aria-label': t('rowCommand'),
                        }),
                  iconPickerFor === index
                    ? h(
                        'div',
                        {
                          style: {
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '8px',
                            border: '1px dashed rgba(128, 128, 128, 0.4)',
                            borderRadius: '8px',
                          },
                        },
                        EMOJI.map((glyph) =>
                          h(
                            'button',
                            {
                              key: glyph,
                              type: 'button',
                              onClick: () => {
                                updateItem(index, { icon: glyph });
                                setIconPickerFor(null);
                              },
                              style: { ...buttonStyle, width: '32px', padding: '4px 0', fontSize: '16px', textAlign: 'center' },
                            },
                            glyph,
                          ),
                        ),
                        h(
                          'button',
                          {
                            type: 'button',
                            onClick: () => {
                              updateItem(index, { icon: '', iconData: '' });
                              setIconPickerFor(null);
                            },
                            style: { ...buttonStyle, padding: '4px 8px' },
                          },
                          t('iconClear'),
                        ),
                        h('input', {
                          value: item.icon,
                          onInput: (event) => updateItem(index, { icon: event.target.value }),
                          placeholder: t('iconCustom'),
                          style: { ...inputStyle, width: '90px' },
                          'aria-label': t('iconCustom'),
                        }),
                        h(
                          'label',
                          { style: { ...buttonStyle, padding: '4px 8px', cursor: 'pointer' }, title: t('iconUpload') },
                          t('iconUpload'),
                          h('input', {
                            type: 'file',
                            accept: 'image/png,image/jpeg,image/gif,image/webp',
                            style: { display: 'none' },
                            onChange: (event) => {
                              const file = event.target.files && event.target.files[0];
                              if (!file) return;
                              if (file.size > 128 * 1024) {
                                setSaveError(t('iconTooBig'));
                                return;
                              }
                              const reader = new FileReader();
                              reader.onload = () => {
                                updateItem(index, { iconData: String(reader.result || ''), icon: '' });
                                setIconPickerFor(null);
                                setSaveError(null);
                              };
                              reader.readAsDataURL(file);
                            },
                          }),
                        ),
                      )
                    : null,
                ),
              ),
          h(
            'div',
            { key: 'command-hint', style: { fontSize: '12px', opacity: 0.65, lineHeight: 1.5, marginTop: '4px' } },
            t('commandHint'),
          ),
        );
      } else if (state.items.length === 0) {
        body = h('div', { style: { padding: '24px 0', opacity: 0.7 } }, t('empty'));
      } else {
        body = h(
          'div',
          { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '12px' } },
          state.items.map((item) => {
            const isService = item.kind === 'service';
            const isGrant = item.kind === 'grant';
            const serviceState = item.state;
            const tone = !isService
              ? 'rgba(128, 128, 128, 0.55)'
              : serviceState === 'running' ? '#3fa96a'
              : serviceState === 'stopped' ? '#8a8f98'
              : serviceState === 'paused' || (typeof serviceState === 'string' && serviceState.endsWith('-pending')) ? '#c9a227'
              : '#c05050';
            const stateText = !isService
              ? (isGrant ? t('grantHint') : null)
              : serviceState === 'running' ? t('stateRunning')
              : serviceState === 'stopped' ? t('stateStopped')
              : serviceState === 'paused' ? t('statePaused')
              : typeof serviceState === 'string' && serviceState.endsWith('-pending') ? t('statePending')
              : serviceState === 'missing' ? t('stateMissing')
              : t('stateUnknown');
            const action = isService && serviceState !== 'running' ? t('actionStart') : isService ? t('actionStop') : null;
            const isBusy = busy === item.id;
            const style = isGrant
              ? { ...rowStyle, alignItems: 'center', padding: '6px 10px', fontSize: '12px', opacity: 0.8, borderStyle: 'dashed', width: 'auto', justifySelf: 'start', gridColumn: '1 / -1' }
              : { ...rowStyle, alignItems: 'flex-start', opacity: isBusy ? 0.6 : 1 };
            return h(
              'button',
              {
                key: item.id,
                type: 'button',
                title: isService ? String(item.service ?? '') : String(item.command ?? ''),
                onClick: () => run(item),
                style,
              },
              h(
                'span',
                { style: { display: 'flex', alignItems: 'center', gap: '8px', flex: '0 0 auto' } },
                h('span', { style: iconStyle }, iconNode(item, 20)),
                isService ? h('span', { style: { width: '8px', height: '8px', borderRadius: '50%', background: tone, flex: '0 0 auto' } }) : null,
              ),
              h(
                'span',
                { style: { display: 'flex', flexDirection: 'column', gap: '2px', flex: '1 1 auto', minWidth: '0' } },
                h(
                  'span',
                  { style: labelStyle },
                  labelOf(item),
                  item.builtin === true
                    ? h('span', { title: t('builtinTag'), style: { marginLeft: '6px', opacity: 0.45, fontSize: '11px' } }, '•')
                    : null,
                ),
                stateText === null ? null : h('span', { style: { fontSize: '12px', opacity: 0.72 } }, stateText + (action === null ? '' : ' · ' + action)),
              ),
            );
          }),
        );
      }

      const footer = h(
        'div',
        { style: { marginTop: 'auto', paddingTop: '18px', fontSize: '12px', opacity: 0.6, display: 'flex', flexDirection: 'column', gap: '4px' } },
        h(
          'div',
          { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
          h('span', null, t('platform') + ':'),
          h(
            'code',
            { title: state.platform, style: { fontFamily: 'var(--dsh-code-font-family, ui-monospace, monospace)' } },
            platformLabel(state.platform),
          ),
        ),
        h(
          'div',
          { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
          h('span', null, t('source') + ':'),
          h(
            'code',
            { title: state.file, style: { fontFamily: 'var(--dsh-code-font-family, ui-monospace, monospace)' } },
            sourceLabel(),
          ),
        ),
        h(
          'div',
          { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
          h('span', null, t('log') + ':'),
          h('code', { style: { fontFamily: 'var(--dsh-code-font-family, ui-monospace, monospace)' } }, state.log || ''),
        ),
      );

      const noticeNode =
        notice === null
          ? null
          : h(
              'div',
              {
                role: 'status',
                style: {
                  marginTop: '14px',
                  fontSize: '13px',
                  padding: '8px 12px',
                  borderRadius: '8px',
                  border: '1px solid rgba(128, 128, 128, 0.28)',
                  background: notice.kind === 'ok' ? 'rgba(64, 160, 96, 0.14)' : 'rgba(200, 80, 80, 0.14)',
                },
              },
              (notice.kind === 'ok' ? '✓ ' : '✕ ') + notice.text,
            );

      return h(
        'div',
        {
          style: {
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
            height: '100%',
            overflow: 'auto',
            padding: 'calc(var(--dsh-frame-top-clearance, 0px) + 24px) 28px 28px',
            color: 'inherit',
            font: 'inherit',
          },
        },
        header,
        banners.length > 0 ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } }, banners) : null,
        noticeNode,
        body,
        footer,
      );
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, DICT), 'quick-launch: dictionaries');
        const t = ctx.locale.bind(NS);

        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, QuickLaunchPage));

        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            { name: 'sidebar.panellist', id: PANEL_ID, order: 1, label: () => t('panel'), locale: NS },
            QuickLaunchIcon,
          ),
        );
      },
    };
  },
});
