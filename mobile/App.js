import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as SecureStore from 'expo-secure-store';

const URL_KEY = 'ed_digest_api_url';
const TOKEN_KEY = 'ed_digest_api_token';

const COPY = {
  'zh-CN': {
    connect: '连接 Ed Digest',
    connectHint: '填写 HTTPS 同步服务地址；局域网开发预览也可使用桌面端显示的地址。',
    apiUrl: 'API 地址',
    token: '访问令牌',
    save: '连接并保存',
    courses: '我的课程',
    noDigest: '这门课还没有摘要',
    refresh: '触发更新',
    disconnect: '断开连接',
    back: '返回',
    error: '连接失败',
    today: '今日必看',
    actions: '行动中心',
    knowledge: '知识库',
    search: '搜索',
    markRead: '标为已读',
    noItems: '暂无内容',
  },
  en: {
    connect: 'Connect Ed Digest',
    connectHint: 'Enter the HTTPS sync-service URL. A desktop LAN URL also works for development preview.',
    apiUrl: 'API URL',
    token: 'Access token',
    save: 'Connect and save',
    courses: 'My courses',
    noDigest: 'No digest for this course yet',
    refresh: 'Run update',
    disconnect: 'Disconnect',
    back: 'Back',
    error: 'Connection failed',
    today: 'Today',
    actions: 'Actions',
    knowledge: 'Knowledge',
    search: 'Search',
    markRead: 'Mark read',
    noItems: 'Nothing here yet',
  },
};

export default function App() {
  const [apiUrl, setApiUrl] = useState('');
  const [token, setToken] = useState('');
  const [settings, setSettings] = useState(null);
  const [courses, setCourses] = useState([]);
  const [digests, setDigests] = useState([]);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [selectedDigest, setSelectedDigest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [homeView, setHomeView] = useState('today');
  const [priorityFeed, setPriorityFeed] = useState([]);
  const [actions, setActions] = useState([]);
  const [knowledgeQuery, setKnowledgeQuery] = useState('');
  const [knowledgeResults, setKnowledgeResults] = useState([]);
  const locale = settings?.interfaceLanguage === 'en' ? 'en' : 'zh-CN';
  const copy = COPY[locale];

  const headers = useMemo(() => ({
    authorization: `Bearer ${token}`,
    'content-type': 'application/json',
  }), [token]);

  async function request(path, options = {}) {
    const base = apiUrl.replace(/\/+$/, '');
    const response = await fetch(`${base}${path}`, {
      ...options,
      headers: { ...headers, ...(options.headers || {}) },
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
    return body;
  }

  async function loadHome() {
    const [nextSettings, courseResult, feedResult, actionResult] = await Promise.all([
      request('/settings'),
      request('/courses'),
      request('/today?hours=168'),
      request('/actions'),
    ]);
    setSettings(nextSettings);
    setCourses(courseResult.courses || []);
    setPriorityFeed(feedResult.items || []);
    setActions(actionResult.actions || []);
  }

  useEffect(() => {
    (async () => {
      const savedUrl = await SecureStore.getItemAsync(URL_KEY);
      const savedToken = await SecureStore.getItemAsync(TOKEN_KEY);
      if (savedUrl && savedToken) {
        setApiUrl(savedUrl);
        setToken(savedToken);
      } else {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!apiUrl || !token) return;
    setLoading(true);
    loadHome().catch((cause) => setError(cause.message)).finally(() => setLoading(false));
  }, [apiUrl, token]);

  async function connect() {
    setError('');
    setLoading(true);
    try {
      await loadHome();
      await SecureStore.setItemAsync(URL_KEY, apiUrl.trim());
      await SecureStore.setItemAsync(TOKEN_KEY, token.trim());
    } catch (cause) {
      setError(cause.message);
    } finally {
      setLoading(false);
    }
  }

  async function openCourse(course) {
    setLoading(true);
    setSelectedCourse(course);
    try {
      const result = await request(`/digests?courseId=${encodeURIComponent(course.id)}`);
      setDigests(result.digests || []);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setLoading(false);
    }
  }

  async function openDigest(item) {
    setLoading(true);
    try {
      setSelectedDigest(await request(`/digests/${encodeURIComponent(item.id)}`));
    } catch (cause) {
      setError(cause.message);
    } finally {
      setLoading(false);
    }
  }

  async function runUpdate() {
    setLoading(true);
    try {
      await request('/runs', { method: 'POST', body: '{}' });
      await loadHome();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setLoading(false);
    }
  }

  async function markRead(item) {
    await request('/attention/thread', {
      method: 'POST',
      body: JSON.stringify({
        key: item.key,
        patch: { readAt: new Date().toISOString() },
      }),
    });
    setPriorityFeed((current) => current.map((entry) =>
      entry.key === item.key
        ? { ...entry, thread: { ...entry.thread, attention: { ...(entry.thread.attention || {}), isRead: true, readAt: new Date().toISOString() } } }
        : entry));
  }

  async function searchKnowledge() {
    if (!knowledgeQuery.trim()) return;
    setLoading(true);
    try {
      const result = await request(`/knowledge/search?q=${encodeURIComponent(knowledgeQuery.trim())}`);
      setKnowledgeResults(result.results || []);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setLoading(false);
    }
  }

  async function disconnect() {
    await SecureStore.deleteItemAsync(URL_KEY);
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setApiUrl('');
    setToken('');
    setSettings(null);
    setCourses([]);
  }

  if (loading) {
    return <SafeAreaView style={styles.center}><ActivityIndicator size="large" color="#5d6cf0" /></SafeAreaView>;
  }

  if (!settings) {
    return (
      <SafeAreaView style={styles.screen}>
        <StatusBar barStyle="dark-content" />
        <View style={styles.connectCard}>
          <View style={styles.logo}><Text style={styles.logoText}>E</Text></View>
          <Text style={styles.title}>{copy.connect}</Text>
          <Text style={styles.muted}>{copy.connectHint}</Text>
          <Text style={styles.label}>{copy.apiUrl}</Text>
          <TextInput
            autoCapitalize="none"
            keyboardType="url"
            value={apiUrl}
            onChangeText={setApiUrl}
            placeholder="https://sync.example.com/api/v1"
            style={styles.input}
          />
          <Text style={styles.label}>{copy.token}</Text>
          <TextInput
            autoCapitalize="none"
            secureTextEntry
            value={token}
            onChangeText={setToken}
            placeholder="Bearer token"
            style={styles.input}
          />
          {!!error && <Text style={styles.error}>{copy.error}: {error}</Text>}
          <Pressable style={styles.primaryButton} onPress={connect}>
            <Text style={styles.primaryButtonText}>{copy.save}</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (selectedDigest) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.topbar}>
          <Pressable onPress={() => setSelectedDigest(null)}><Text style={styles.link}>{copy.back}</Text></Pressable>
          <Text style={styles.topbarTitle}>{selectedDigest.courseCode || selectedDigest.title}</Text>
          <View style={styles.topbarSpace} />
        </View>
        <ScrollView contentContainerStyle={styles.reader}>
          <Text selectable style={styles.markdown}>{selectedDigest.markdown}</Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (selectedCourse) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.topbar}>
          <Pressable onPress={() => setSelectedCourse(null)}><Text style={styles.link}>{copy.back}</Text></Pressable>
          <Text style={styles.topbarTitle}>{selectedCourse.code || selectedCourse.name}</Text>
          <View style={styles.topbarSpace} />
        </View>
        <FlatList
          data={digests}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.empty}>{copy.noDigest}</Text>}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => openDigest(item)}>
              <Text style={styles.cardTitle}>{item.mode === 'listing' ? 'Update list' : 'AI digest'}</Text>
              <Text style={styles.muted}>{new Date(item.createdAt).toLocaleString(locale)}</Text>
              <Text style={styles.badge}>{item.updatedThreads} updates</Text>
            </Pressable>
          )}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <View><Text style={styles.eyebrow}>ED DIGEST</Text><Text style={styles.title}>Focus</Text></View>
        <Pressable onPress={disconnect}><Text style={styles.link}>{copy.disconnect}</Text></Pressable>
      </View>
      {!!error && <Text style={styles.errorBanner}>{error}</Text>}
      <View style={styles.tabs}>
        {[
          ['today', copy.today],
          ['actions', copy.actions],
          ['knowledge', copy.knowledge],
          ['courses', copy.courses],
        ].map(([id, label]) => (
          <Pressable key={id} style={[styles.tab, homeView === id && styles.tabActive]} onPress={() => setHomeView(id)}>
            <Text style={[styles.tabText, homeView === id && styles.tabTextActive]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {homeView === 'today' && (
        <FlatList
          data={priorityFeed.filter((item) => !item.thread?.attention?.isRead)}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.empty}>{copy.noItems}</Text>}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.cardTop}><Text style={styles.priority}>{item.thread.priority}</Text><Text style={styles.badge}>{item.courseCode || item.courseName}</Text></View>
              <Text style={styles.cardTitle}>{item.thread.title}</Text>
              <Text style={styles.muted}>{item.thread.oneLine}</Text>
              {!!item.thread.changeSummary && <Text style={styles.change}>{item.thread.changeSummary}</Text>}
              <Pressable onPress={() => markRead(item)}><Text style={styles.link}>{copy.markRead}</Text></Pressable>
            </View>
          )}
        />
      )}
      {homeView === 'actions' && (
        <FlatList
          data={actions}
          keyExtractor={(item) => `${item.key}:${item.id}`}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.empty}>{copy.noItems}</Text>}
          renderItem={({ item }) => (
            <View style={[styles.card, item.completed && styles.completed]}>
              <Text style={styles.badge}>{item.courseCode || item.courseName}</Text>
              <Text style={styles.cardTitle}>{item.title}</Text>
              {!!item.details && <Text style={styles.muted}>{item.details}</Text>}
              {!!item.dueAt && <Text style={styles.due}>{new Date(item.dueAt).toLocaleString(locale)}</Text>}
            </View>
          )}
        />
      )}
      {homeView === 'knowledge' && (
        <View style={styles.knowledge}>
          <TextInput value={knowledgeQuery} onChangeText={setKnowledgeQuery} placeholder={copy.knowledge} style={styles.input} returnKeyType="search" onSubmitEditing={searchKnowledge} />
          <Pressable style={styles.searchButton} onPress={searchKnowledge}><Text style={styles.primaryButtonText}>{copy.search}</Text></Pressable>
          <FlatList
            data={knowledgeResults}
            keyExtractor={(item) => `${item.courseId}:${item.thread.id}`}
            contentContainerStyle={styles.knowledgeList}
            ListEmptyComponent={<Text style={styles.empty}>{copy.noItems}</Text>}
            renderItem={({ item }) => (
              <View style={styles.card}>
                <Text style={styles.badge}>{item.courseCode || item.courseName}</Text>
                <Text style={styles.cardTitle}>{item.thread.title}</Text>
                <Text style={styles.muted}>{item.thread.oneLine}</Text>
              </View>
            )}
          />
        </View>
      )}
      {homeView === 'courses' && (
        <FlatList
          data={courses}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => openCourse(item)}>
              <Text style={styles.cardTitle}>{item.code || item.name}</Text>
              <Text style={styles.muted}>{item.name}</Text>
            </Pressable>
          )}
        />
      )}
      <Pressable style={styles.floatingButton} onPress={runUpdate}>
        <Text style={styles.primaryButtonText}>{copy.refresh}</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f7fb' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f7fb' },
  connectCard: { flex: 1, justifyContent: 'center', paddingHorizontal: 28, maxWidth: 560, width: '100%', alignSelf: 'center' },
  logo: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#5d6cf0', marginBottom: 20 },
  logoText: { color: '#fff', fontSize: 24, fontWeight: '800' },
  title: { color: '#182230', fontSize: 28, fontWeight: '800', marginBottom: 8 },
  muted: { color: '#667085', fontSize: 14, lineHeight: 21 },
  label: { color: '#344054', fontSize: 13, fontWeight: '700', marginTop: 20, marginBottom: 7 },
  input: { minHeight: 48, paddingHorizontal: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: '#d0d5dd', borderRadius: 10 },
  error: { color: '#d92d20', marginTop: 14 },
  primaryButton: { minHeight: 50, alignItems: 'center', justifyContent: 'center', backgroundColor: '#5d6cf0', borderRadius: 11, marginTop: 22 },
  primaryButtonText: { color: '#fff', fontWeight: '750' },
  header: { padding: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { color: '#5d6cf0', fontSize: 11, fontWeight: '800', letterSpacing: 1.5, marginBottom: 5 },
  link: { color: '#5d6cf0', fontWeight: '700' },
  list: { padding: 16, paddingBottom: 100 },
  card: { padding: 17, marginBottom: 10, backgroundColor: '#fff', borderRadius: 13, borderWidth: 1, borderColor: '#e4e7ec' },
  cardTitle: { color: '#182230', fontSize: 16, fontWeight: '750', marginBottom: 5 },
  badge: { alignSelf: 'flex-start', color: '#5d6cf0', fontSize: 12, fontWeight: '700', marginTop: 10 },
  empty: { color: '#667085', textAlign: 'center', marginTop: 80 },
  floatingButton: { position: 'absolute', left: 24, right: 24, bottom: 24, minHeight: 52, alignItems: 'center', justifyContent: 'center', backgroundColor: '#5d6cf0', borderRadius: 14 },
  topbar: { minHeight: 62, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#e4e7ec' },
  topbarTitle: { flex: 1, textAlign: 'center', color: '#182230', fontWeight: '750' },
  topbarSpace: { width: 40 },
  reader: { padding: 22, paddingBottom: 80 },
  markdown: { color: '#182230', fontSize: 15, lineHeight: 24 },
  errorBanner: { color: '#d92d20', backgroundColor: '#fef3f2', padding: 12, marginHorizontal: 16, borderRadius: 8 },
  tabs: { flexDirection: 'row', paddingHorizontal: 16, gap: 6, marginBottom: 4 },
  tab: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: '#eef0f4' },
  tabActive: { backgroundColor: '#e8e9ff' },
  tabText: { color: '#667085', fontSize: 12, fontWeight: '700' },
  tabTextActive: { color: '#4c54c8' },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  priority: { color: '#9b5b20', fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  change: { color: '#5053b8', backgroundColor: '#f0f0ff', padding: 10, borderRadius: 8, marginVertical: 10, lineHeight: 19 },
  completed: { opacity: 0.55 },
  due: { color: '#9b5b20', fontSize: 12, fontWeight: '700', marginTop: 10 },
  knowledge: { flex: 1, padding: 16 },
  knowledgeList: { paddingTop: 12, paddingBottom: 100 },
  searchButton: { minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#5d6cf0', borderRadius: 10, marginTop: 8 },
});
