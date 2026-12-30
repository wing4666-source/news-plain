/* ============================================================
   やさしいニュース — 5分でわかる今週の流れ（小学生にもわかる言葉版 v2）
   マインドマップは Diagrams.mindmap() で描く。
   branches は6つまで。title は約8文字、sub は約10文字までにすると見やすい。
   ============================================================ */
window.WEEKLY_FLOW = {
  weekLabel: '12月24日〜12月30日',
  updatedAt: '2026-12-30T10:00:00+09:00',
  center: {
    label: '2026年末の日本',
    sub: '今週のつながり'
  },
  branches: [
    {
      id: 'w-budget',
      title: '予算151.7兆円',
      sub: '防衛・社会保障が増',
      color: '#6B4EAA',
      articleIds: ['budget-2027', 'tax-reform-2027', 'japan-security'],
      detail: '12月25日に閣議決定。前の年より約29兆円増えて、3年続けて過去最大です。足りない分は国債（借金）でまかないます。防衛費は48.4%増えました。'
    },
    {
      id: 'w-tax',
      title: '食品の税1%',
      sub: '2027年4月から',
      color: '#C23B6E',
      articleIds: ['food-tax-cut', 'childcare-support-2027'],
      detail: '12月14日に成立。お酒と外食を除く食品の消費税が、2027年4月から2年間、8%から1%になります。残りの1%は支援金で補います。'
    },
    {
      id: 'w-myna',
      title: 'マイナ停止中',
      sub: '復旧は1月の見込み',
      color: '#2E8B57',
      articleIds: ['myna-portal', 'cyber-attacks-2026'],
      detail: '12月19日からマイナポータルが止まっています。12月25日、デジタル庁は最大30万人分の情報が漏れた可能性を発表しました。2026年は楽天証券などでも情報漏れがありました。'
    },
    {
      id: 'w-2027',
      title: '2027年へ',
      sub: '年金0.9%増の見込み',
      color: '#0E8A8A',
      articleIds: ['changes-2027', 'pension-2027', 'health-insurance', 'year-end-2026-checklist'],
      detail: '1月に防衛特別所得税が始まり、4月に子ども・子育て支援金が8000億円に増えます。9月に厚生年金の上限が68万円、10月に社会保険の対象が広がります。年金は0.9%増の見込みです。'
    },
    {
      id: 'w-food',
      title: '値上げ4445品目',
      sub: '1〜3月の食品',
      color: '#E4572E',
      articleIds: ['food-prices', 'japan-energy', 'minimum-wage'],
      detail: '帝国データバンクの調査では、2027年1〜3月に値上げする食品は4,445品目です。前の年の約3倍で、4月の消費税減税の前に値上げが集まっています。'
    },
    {
      id: 'w-mizuho',
      title: 'みずほ元日休止',
      sub: '1/1〜1/3に停止',
      color: '#1B6CA8',
      articleIds: ['mizuho-newyear', 'year-end-2026-checklist'],
      detail: 'みずほ銀行はサイバー攻撃に備えて、ネットバンキングやアプリを止めます。1月1日午前2時から1月3日午前8時までです。期間中はATMを使います。'
    }
  ],
  connections: [
    {
      title: '国の財布と家計は、2027年4月でつながる',
      text: '食品の消費税が1%に下がるのは2027年4月からです。でもその前に、1〜3月の値上げが4,445品目あります。安くなる前に、高くなるものが先に来るかもしれません。',
      articleIds: ['food-tax-cut', 'food-prices', 'budget-2027']
    },
    {
      title: '物価・金利・給料の「いたちごっこ」',
      text: '11月の物価は2.6%上がり、日銀は金利を1.5%に上げました。実質賃金は10月まで10か月連続で増えました。でも物価がまた上がると、減ってしまう心配があります。',
      articleIds: ['cpi-nov', 'boj-rate-hike', 'wages']
    },
    {
      title: '便利になるほど、安全も大切',
      text: 'マイナポータルの情報流出、楽天証券の大規模な漏えい、みずほの元日休止。便利なサービスが増えるほど、サイバー攻撃への備えが暮らしに直結します。',
      articleIds: ['myna-portal', 'cyber-attacks-2026', 'mizuho-newyear']
    },
    {
      title: '遠い国の戦争が、家計に届く',
      text: '2026年2月のイラン攻撃とホルムズ海峡の封鎖で原油が高くなりました。日本の原油は9割以上が中東からです。ガソリン代や電気代の支援は、家計を助けるために続いています。',
      articleIds: ['iran-hormuz', 'japan-energy', 'energy-support']
    }
  ],
  prevWeek: [
    { text: '12月25日：来年の予算案が151兆6587億円に決まったよ', articleId: 'budget-2027' },
    { text: '12月18日：日銀が金利を1.5%に上げた（2026年3回目）', articleId: 'boj-rate-hike' },
    { text: '12月18日：11月の物価は2.6%上がった', articleId: 'cpi-nov' },
    { text: '12月14日：食品の消費税を1%にする法律が成立', articleId: 'food-tax-cut' }
  ]
};
