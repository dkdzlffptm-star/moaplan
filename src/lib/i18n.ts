/**
 * 모아플랜 다국어(i18n) 기반.
 *
 * - 앱 UI 언어는 사용자가 확정한 2개 언어만 지원한다: 한국어(ko) / English(en).
 *   (일본어·중국어는 앱 전체 UI가 아니라 '기사님께 보여주기' 현지어 변환에서만 쓴다.)
 * - 처음 실행하면 브라우저/기기 언어를 보고 한국어권이면 ko, 그 외는 en으로 시작한다.
 * - 사용자가 고른 언어는 기기에 저장되고, 화면의 언어 전환 버튼으로 즉시 바뀐다.
 * - 문구는 아래 MESSAGES 사전 한 곳에 모아 두었으니, 남은 화면은 키만 추가하면 된다.
 */
import { useEffect, useState } from 'react';

export type Lang = 'ko' | 'en';

const LANG_KEY = 'moaplan.lang.v1';

/** ko/en 문구 사전. 새 화면을 번역할 때 여기에 키를 추가한다. */
const MESSAGES: Record<string, { ko: string; en: string }> = {
  'app.name': { ko: '모아플랜', en: 'MoaPlan' },

  // 하단 탭
  'nav.home': { ko: '내 일정', en: 'Plans' },
  'nav.stash': { ko: '공동보관함', en: 'Stash' },
  'nav.explore': { ko: '코스 둘러보기', en: 'Explore' },
  'nav.me': { ko: '마이', en: 'My' },
  'nav.label': { ko: '주요 메뉴', en: 'Main menu' },

  // 로그인
  // v23.33: 기능 칩 3개만으로는 '무엇을 대신하는 앱인지'가 한 문장으로 전달되지 않는다는 외부 평가에 따라
  // 첫 화면 문장을 **일행과 함께 쓰는 보드**라는 포지셔닝 한 문장으로 바꿎다(칩은 그 근거로 남긴다).
  'login.tagline': { ko: '링크 하나로 일행과 함께 짜는 여행·모임 일정', en: 'One link, one shared plan for your trip and your crew' },
  'login.tag1': { ko: '일정 한눈에', en: 'All plans at a glance' },
  'login.tag2': { ko: 'AI 10초 코스', en: 'AI course in 10 sec' },
  'login.tag3': { ko: 'N빵 정산', en: 'Split the bill' },
  'login.browse': { ko: '로그인 없이 둘러보기', en: 'Try it without signing in' },
  'login.browseLoading': { ko: '모아플랜을 준비하고 있어요', en: 'Getting MoaPlan ready' },
  'login.browseLoadingHint': {
    ko: '처음 한 번만 몇 초 걸려요. 곧 바로 시작할 수 있어요.',
    en: 'This takes a few seconds the first time. Almost there.',
  },
  'login.browseHint': {
    ko: '가입 없이 바로 시작 · 일정·지도·공유·투표 모두 체험',
    en: 'No sign-up needed · plans, map, sharing and polls are all open',
  },
  'login.orAccount': { ko: '또는 계정으로', en: 'or with an account' },
  'login.google': { ko: 'Google로 계속하기', en: 'Continue with Google' },
  'login.kakao': { ko: '카카오로 계속하기', en: 'Continue with Kakao' },
  'login.apple': { ko: 'Apple로 계속하기', en: 'Continue with Apple' },
  'login.soon': { ko: '출시 예정', en: 'Coming soon' },
  'login.demoNote': {
    ko: 'Google·카카오·Apple 인증은 정식 출시 후 연결돼요. 지금은 모든 버튼이 기기 안 데모 계정으로 시작합니다.',
    en: 'Google, Kakao and Apple sign-in arrive with the official release. For now every button starts a demo account on this device.',
  },
  'login.liveNote': {
    ko: '계정으로 로그인하면 여러 기기에서 같은 일정을 볼 수 있어요.',
    en: 'Sign in to see the same plans on every device.',
  },
  'login.kakaoFail': {
    ko: '카카오 로그인에 실패했어요. 잠시 후 다시 시도해 주세요.',
    en: 'Kakao sign-in failed. Please try again in a moment.',
  },
  'login.kakaoRateLimit': {
    ko: '카카오 로그인 요청이 잠시 몰렸어요. 1분 뒤 다시 시도해 주세요.',
    en: 'Too many Kakao sign-in attempts. Please try again in a minute.',
  },
  'login.liveNoteNoSocial': {
    ko: '둘러보기로 시작해도 일정은 서버에 저장돼 다른 기기에서도 열려요. 계정 로그인은 출시 준비 중입니다.',
    en: 'Even as a guest your plans are saved on the server and open on other devices. Account sign-in is coming soon.',
  },
  'login.demoBadge': { ko: '데모 모드 · 모든 기능을 이 기기에서 사용할 수 있어요', en: 'Demo mode · every feature works on this device' },
  'login.agreePrefix': { ko: '계속하면', en: 'By continuing you agree to the' },
  'login.terms': { ko: '이용약관', en: 'Terms of Service' },
  'login.and': { ko: '및', en: 'and' },
  'login.privacy': { ko: '개인정보처리방침', en: 'Privacy Policy' },
  'login.agreeSuffix': { ko: '에 동의하게 됩니다.', en: '.' },
  'login.fail': { ko: '로그인에 실패했어요. 잠시 후 다시 시도해 주세요.', en: "Couldn't sign in. Please try again in a moment." },
  'login.browseFail': { ko: '둘러보기를 시작하지 못했어요.', en: "Couldn't start the tour." },
  'login.browseRateLimit': {
    ko: '지금 이 네트워크에서 익명 체험 한도(시간당 15회)를 넘었어요. 약 1시간 뒤 다시 시도하거나 Google 로그인으로 시작해 주세요.',
    en: 'The anonymous trial limit for this network (15 per hour) is used up. Try again in about an hour, or continue with Google.',
  },

  // 홈
  /* v23.43 ③ — 첫 문장이 '무엇을 모으는지' 드러나지 않는다는 외부 평가(Gemini) 지적.
     인사말 대신 이 앱의 협업 가치(링크 하나로 일행과 함께)를 첫 줄에 둔다. */
  'home.greetingGuest': { ko: '링크로 함께 짜는 모임·여행 일정', en: 'Trips and meetups, planned together with one link' },
  'home.greeting': { ko: '{name}님, 링크로 함께 짜는 일정', en: 'Hi {name} — plan it together with one link' },
  /* v23.61 ③ — 첫 화면만으로 '이 앱이 뭘 해 주는지'가 안 잡힌다(GPT 1순위·Claude 3순위).
     인사말(협업 가치) 아래에 **범위**를 12px 한 줄로 적는다 — 일정·지도·정산이라는 세 축.
     v23.69 ④ — "무엇이 중심이고 무엇이 붙는가"를 한눈에(GPT): 여행·모임 일정이 중심, 지도·정산은 그에 붙는다.
     390·360 모두 한 줄(h ≤ 16) 계약(v2361 ③)을 지키도록 짧게 쓴다. */
  'home.purpose': {
    /* v23.106 ② — 제목과 겹치는 '링크로 함께 짜…여행·모임 일정'을 걷어내고 범위(투표·지도·정산)만 한 줄로. */
    ko: '장소 투표 · 지도 · N빵 정산을 일정 한곳에',
    en: 'Place voting, maps and bill splitting — all in one plan',
  },
  'home.upcoming': { ko: '다가오는 일정', en: 'Upcoming' },
  'home.statsPrefix': { ko: '다가오는 일정 ', en: 'Upcoming ' },
  'home.statsSuffix': { ko: '개 · 전체 {total}개', en: ' · {total} in total' },
  /* v23.163 ② — 다가오는 수와 전체 수가 같으면 '다가오는 일정 1개 · 전체 1개'처럼 '1개'가 두 번 나왔다. 같을 때는 한 번만 적는다. */
  'home.statsUpcomingOnly': { ko: '다가오는 일정 {n}개', en: 'Upcoming {n}' },
  /* v23.158 ② — 홈 통계는 내 일정만 세고, 예시(샘플) 일정은 따로 센다(예시 합산 혼동 제거).
     v23.159 ⑥ — 화면은 useTranslate 의 tr() 로 문장을 직접 쓰므로, 정의만 되고 쓰이지 않던 불필요한 키 2개(statsSampleOnly·statsSampleSuffix)를 지웠다(교차리뷰 확인 · 동작 영향 0). */
  'home.total': { ko: '전체', en: 'all' },
  'home.unitPlans': { ko: '개', en: '' },
  'home.guideTitle': { ko: '모아플랜 3단계 시작 가이드', en: 'Get started in 3 steps' },
  'home.guideTitleShared': { ko: '초대받은 일정부터 열어 보세요', en: 'Start with the plan you were invited to' },
  'home.sharedBadge': { ko: '공유받음', en: 'Shared' },
  'home.exampleBadge': { ko: '예시', en: 'Sample' },
  'home.guideSub': { ko: '샘플 일정으로 1분이면 핵심 기능을 다 써 볼 수 있어요.', en: 'A minute with the sample plans shows you every core feature.' },
  'home.guideStep1': { ko: '샘플 일정을 열어 타임라인과 지도를 봐요', en: 'Open a sample plan to see its timeline and map' },
  'home.guideStep2': { ko: '지도에서 핀을 찍어 장소를 추가해요', en: 'Drop a pin on the map to add a place' },
  'home.guideStep3': { ko: '공유 링크로 친구를 초대하고 투표해요', en: 'Invite friends with a link and vote together' },
  'home.guideOpen': { ko: '샘플 일정 열어 보기', en: 'Open a sample plan' },
  'home.guideDone': { ko: '확인했어요', en: 'Got it' },
  'home.guideClose': { ko: '시작 가이드 닫기', en: 'Close the getting-started guide' },
  'home.guideSharedLine': {
    ko: '초대받은 일정을 열어 일행과 함께 장소를 추가해 보세요.',
    en: 'Open the plan you were invited to and add places together.',
  },
  'home.aiTitle': { ko: 'AI 10초 코스', en: 'AI course in 10 sec' },
  'home.aiDesc': { ko: '한 줄 요청으로 일정표를 바로 만들어요', en: 'Make a plan from one line' },
  'home.stashTitle': { ko: '장소 보관함', en: 'Place stash' },
  'home.stashSub': { ko: '맛집·릴스에서 본 장소를 모아 코스로 조합', en: 'Collect places from reels and restaurants into a route' },
  'home.stashUnit': { ko: '곳', en: ' places' },
  'home.filterAll': { ko: '전체', en: 'All' },
  'home.filterDaily': { ko: '모임·당일', en: 'Meetup / day' },
  'home.filterTravel': { ko: '여행', en: 'Travel' },
  'home.emptyAll': { ko: '아직 일정이 없어요', en: 'No plans yet' },
  'home.emptyDaily': { ko: '일상 일정이 없어요', en: 'No everyday plans yet' },
  'home.emptyTravel': { ko: '여행 일정이 없어요', en: 'No travel plans yet' },
  'home.emptyBody1': { ko: '장소를 모으고 시간표를 정리해 보세요.', en: 'Collect places and lay out your day.' },
  'home.emptyBody2': { ko: 'AI가 10초 만에 코스를 만들어 드려요.', en: 'AI can draft the whole course in 10 seconds.' },
  'home.emptyCta': { ko: '새 일정 만들기', en: 'Create a plan' },
  'home.newPlan': { ko: '새 일정', en: 'New plan' },
  'home.itemCount': { ko: '장소 {count}곳', en: '{count} places' },
  'home.endedTitle': { ko: '종료된 일정', en: 'Past plans' },
  'home.endedExpand': { ko: '펼치기', en: 'Show' },
  'home.endedCollapse': { ko: '접기', en: 'Hide' },
  'home.noUpcomingAll': { ko: '다가오는 일정이 없어요', en: 'No upcoming plans' },
  'home.noUpcomingDaily': { ko: '다가오는 일상 일정이 없어요', en: 'No upcoming everyday plans' },
  'home.noUpcomingTravel': { ko: '다가오는 여행 일정이 없어요', en: 'No upcoming trips' },
  'home.noUpcomingBody': {
    ko: '지난 일정은 아래에서 다시 볼 수 있어요.',
    en: 'Your past plans are kept just below.',
  },
  'home.loadFail': { ko: '일정을 불러오지 못했어요.', en: "Couldn't load your plans." },
  'home.proLabel': { ko: '팀 패스 보기', en: 'View Team Pass' },
  'home.proUsing': { ko: '팀 패스', en: 'Team Pass' },
  'home.settings': { ko: '설정', en: 'Settings' },

  // 일자 표기
  'plan.day': { ko: 'Day {n}', en: 'Day {n}' },
  'plan.dday': { ko: 'D-{n}', en: 'D-{n}' },
  'plan.today': { ko: 'D-Day', en: 'Today' },
  'plan.ongoing': { ko: '여행 {n}일차', en: 'Day {n}' },
  'plan.past': { ko: '종료', en: 'Ended' },
  'plan.sameDay': { ko: '당일', en: 'day trip' },
  'plan.nights': { ko: '{nights}박 {days}일', en: '{nights} nights · {days} days' },

  // 일정 화면
  'plan.share': { ko: '공유', en: 'Share' },
  'plan.more': { ko: '더보기', en: 'More' },
  'plan.pdf': { ko: '요약 일정표 인쇄·PDF', en: 'Print or save PDF' },
  'plan.back': { ko: '뒤로', en: 'Back' },
  'plan.destEmpty': { ko: '목적지 미정', en: 'Destination not set' },
  'plan.publicCourse': { ko: '공개 코스', en: 'Public course' },
  'plan.myPlan': { ko: '내 일정', en: 'My plan' },
  'plan.sharedPlan': { ko: '공유받은 일정', en: 'Shared with me' },
  'plan.leave': { ko: '이 일정에서 나가기', en: 'Leave this plan' },
  'plan.leaveTitle': { ko: '이 일정에서 나갈까요?', en: 'Leave this plan?' },
  'plan.leaveBody': {
    ko: '내 일정 목록과 약속 라이브에서 빠지고, 주최자 화면에도 참여 중으로 보이지 않아요. 일정 자체는 주최자에게 그대로 남아요.',
    en: 'You leave the shared plan and live status. The plan stays with the host.',
  },
  'plan.leaveDone': { ko: '일정에서 나왔어요.', en: 'You left the plan.' },
  'plan.rotateLink': { ko: '초대 링크 다시 만들기', en: 'Reset invite link' },
  'plan.rotateDone': { ko: '새 링크를 만들었어요. 예전 링크는 더 이상 열리지 않아요.', en: 'New link created. The old link no longer works.' },
  'plan.membersTitle': { ko: '함께하는 멤버', en: 'People with you' },
  'plan.removeMember': { ko: '내보내기', en: 'Remove' },
  'plan.removeMemberDone': { ko: '{name}님을 일정에서 내보냈어요.', en: 'Removed {name} from the plan.' },
  'share.nickname': { ko: '일행에게 보일 이름', en: 'Your name for the group' },
  'share.nicknameHint': { ko: '예: 지민', en: 'e.g. Jimin' },
  'share.joinNow': { ko: '{name} 이름으로 바로 참여', en: 'Join as {name}' },
  'share.joinPlain': { ko: '닉네임으로 바로 참여', en: 'Join with a nickname' },
  'share.joinDesc': {
    ko: '닉네임만 적으면 바로 참여돼요. 내 일정에도 자동으로 추가되고, 서로의 상태가 실시간으로 보여요.',
    en: 'Just type a nickname. The plan is added to yours and live status updates in real time.',
  },
  'share.kakaoBlock': {
    ko: '카톡에서는 구글 로그인이 막혀 있어요. 닉네임으로 바로 참여하거나, 오른쪽 위 ⋯에서 외부 브라우저로 열어 주세요.',
    en: 'Google sign-in is blocked in KakaoTalk. Join with a nickname, or open in your browser from the ⋯ menu.',
  },
  'share.googleBeta': { ko: 'Google 계정으로 로그인 (베타 테스터 전용)', en: 'Sign in with Google (beta testers)' },
  'share.waiting': { ko: '초대 대기 중', en: 'Waiting for guests' },
  'plan.livePromise': { ko: '약속 라이브', en: 'Live status' },
  'plan.travelMode': { ko: '여행 모드', en: 'Travel mode' },
  'plan.addDay': { ko: '일자 추가', en: 'Add a day' },
  'plan.tabTimeline': { ko: '일정', en: 'Plan' },
  'plan.tabChecklist': { ko: '준비물', en: 'Checklist' },
  'plan.tabSplit': { ko: 'N빵 정산', en: 'Split' },
  'plan.tabPhotobook': { ko: '포토북', en: 'Photos' },
  'plan.notFoundTitle': { ko: '일정을 찾을 수 없어요', en: "We couldn't find this plan" },
  'plan.deleted': { ko: "'{title}'을(를) 삭제했어요.", en: "Deleted '{title}'." },
  'plan.deletedMore': { ko: "'{title}' 외 {n}개를 삭제했어요.", en: "Deleted '{title}' and {n} more." },
  'plan.undo': { ko: '실행 취소', en: 'Undo' },
  'plan.undoDayMoved': { ko: 'Day {day}에서 지운 장소를 되살렸어요.', en: 'Restored on Day {day}.' },
  'plan.undoN': { ko: '실행 취소 ({n})', en: 'Undo ({n})' },

  'timeline.customPin': { ko: '자유 핀', en: 'Custom pin' },
  'timeline.voucher': { ko: '바우처', en: 'Voucher' },
  'timeline.closedWarn': { ko: '{day}요일 휴무 주의', en: 'Closed on {day}' },
  'timeline.planB': { ko: '대안', en: 'Backup' },
  'timeline.voucherAdd': { ko: '바우처+', en: 'Voucher+' },
  'timeline.photo': { ko: '사진', en: 'Photos' },
  'timeline.placesCost': { ko: '{count}곳 · 예상 {cost}', en: '{count} places · est. {cost}' },
  'timeline.dragHint': { ko: '핸들을 잡고 끌어 순서 변경', en: 'Drag the handle to reorder' },
  'timeline.emptyTitle': { ko: '이 날은 아직 일정이 없어요', en: 'Nothing planned for this day yet' },
  'timeline.emptyBody': { ko: '장소를 담으면 날짜별 시간순 타임라인이 만들어져요.', en: 'Add a place and a timeline builds itself by day, in time order.' },
  'timeline.addFirst': { ko: '첫 장소 추가', en: 'Add the first place' },
  'timeline.pickOnMap': { ko: '지도에서 장소 선택', en: 'Pick a place on the map' },
  'timeline.addPlace': { ko: '장소 추가', en: 'Add place' },
  'timeline.bulkOrder': { ko: '순서·편집', en: 'Order & edit' },
  'timeline.bulk': { ko: '순서·편집', en: 'Order' },
  'timeline.deleteItem': { ko: '{title} 삭제', en: 'Delete {title}' },
  'timeline.editItem': { ko: '{title} 수정', en: 'Edit {title}' },

  'live.title': { ko: '약속 라이브', en: 'Live status' },
  'live.titleTap': { ko: '약속 라이브 (탭해 상태 변경)', en: 'Live status (tap to change)' },
  'live.minus': { ko: '-15분', en: '-15 min' },
  'live.plus15': { ko: '+15분 밀기', en: 'Delay 15 min' },
  'live.plus30': { ko: '+30분', en: '+30 min' },
  'live.guests': { ko: '공유한 지인 {n}명 · 실시간 반영', en: '{n} people shared · live' },
  'live.inviteHint': { ko: '지인에게 공유하면 약속 라이브에 실시간으로 표시돼요.', en: 'Share with friends to show them here in real time.' },
  'live.myState': { ko: '내 상태: {mine} · 공유 지인: {guests}', en: 'My status: {mine} · Shared friends: {guests}' },
  'live.s1': { ko: '준비중', en: 'Getting ready' },
  'live.s2': { ko: '출발함', en: 'On the way' },
  'live.s3': { ko: '도착완료', en: 'Arrived' },

  // 공유 화면
  'share.shared': { ko: '공유된 일정', en: 'Shared plan' },
  'share.signIn': { ko: '로그인', en: 'Sign in' },
  'share.travel': { ko: '여행 일정', en: 'Travel plan' },
  'share.daily': { ko: '일상 일정', en: 'Everyday plan' },
  'share.places': { ko: '{count}개 장소', en: '{count} places' },
  'share.linkTitle': { ko: '링크로 받은 일정을 보고 있어요', en: "You're viewing a plan from a link" },
  'share.linkDesc1': {
    ko: '일정 제목·날짜·장소·메모가 링크에 담겨 있어 다른 폰에서도 그대로 열려요. 숙소 비밀번호·바우처·정산 내역은 보내지 않아요.',
    en: 'The title, dates, places and notes travel inside the link, so it opens on any phone. Lodging passwords, vouchers and bills are not included.',
  },
  'share.linkDesc2': {
    ko: '좋아요·참여 확인은 일정을 만든 사람과 서버로 연결되면 자동으로 반영돼요.',
    en: 'Likes and RSVPs sync once you connect to the plan owner’s server.',
  },
  'share.linkDroppedBanner': {
    ko: '일정이 길어 뒤쪽 {dropped}개 장소는 이 링크에 담지 못했어요. 전체 일정은 앱에서 확인해 주세요.',
    en: 'This plan is long, so {dropped} later places are not in this link. Open the app for the full plan.',
  },
  'share.linkTrim': {
    ko: '일정이 길어 링크 용량을 줄였어요. 메모·지도 좌표는 빠지고 장소 {dropped}곳은 링크에 담지 못했어요.',
    en: 'This plan is long, so the link was slimmed: notes and map points are left out, and {dropped} places could not fit.',
  },
  'share.emptyDay': { ko: '이 날은 등록된 장소가 없어요.', en: 'No places on this day yet.' },
  'share.copyLink': { ko: '링크 복사', en: 'Copy link' },
  'share.copied': { ko: '공유 링크를 복사했어요.', en: 'Link copied.' },
  'share.copyFail': { ko: '복사에 실패했어요.', en: "Couldn't copy the link." },
  'share.ctaEdit': { ko: '내 일정 편집하기', en: 'Edit my plan' },
  'share.ctaStart': { ko: '모아플랜 시작하고 내 일정 만들기', en: 'Start MoaPlan and make my own plan' },
  'share.ctaCopy': { ko: '이 일정을 내 일정으로 복사하기', en: 'Copy this plan to mine' },
  'share.publicOff': { ko: '공유가 종료된 일정이에요', en: 'This plan is no longer shared' },
  'share.publicOffDesc': {
    ko: '링크가 오래되었거나 공개가 꺼져 있어요. 일정을 만든 분에게 새 링크를 요청해 주세요.',
    en: 'The link is old or sharing was turned off. Ask the owner for a new link.',
  },
  'share.browse': { ko: '모아플랜 둘러보기', en: 'Look around MoaPlan' },

  // 마이페이지
  'me.title': { ko: '마이페이지', en: 'My page' },
  'me.guest': { ko: '게스트', en: 'Guest' },
  'me.noEmail': { ko: '이메일 없이 둘러보는 중', en: 'Browsing without an email' },
  'me.noEmailLinked': { ko: '이메일 없이 연결된 계정', en: 'Account linked without an email' },
  'me.myPlans': { ko: '내 일정', en: 'My plans' },
  'me.savedPlaces': { ko: '모은 장소', en: 'Saved places' },
  'me.proUsing': { ko: '모아플랜 팀 패스 이용 중', en: 'MoaPlan Team Pass active' },
  'me.proOpen': { ko: '모아플랜 팀 패스', en: 'MoaPlan Team Pass' },
  'me.proBenefitsUsing': { ko: '오프라인 팩 · 다통화 정산 리포트 · 포토북 무제한', en: 'Offline pack · settlement report · unlimited photo book' },
  'me.proBenefits': { ko: '오프라인 팩 · 다통화 정산 리포트 · 포토북 무제한', en: 'Offline pack · settlement report · unlimited photo book' },
  'me.guestWarnTitle': { ko: '지금은 이 기기에만 저장돼요', en: 'Saved on this device only' },
  'me.guestWarnBody': {
    /* v23.90 ② — 배너 본문 4줄(227px) → 2~3줄. 복원 경로 같은 세부 절차는 바로 아래 '저장·백업 안내 다시 보기' 시트가 맡고,
       배너는 위험·순서(1/2 백업 저장 → 2/2 Google 로그인 → 복원)·카카오 한 줄만 짧게 말한다. */
    /* v23.163 ④ — 게스트 저장 시트의 요약 문장('이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요')과
       첫 문장을 글자 그대로 맞춘다(06a↔시트 게스트 안내 문구 일치). 390 에서 3줄(63px) 유지. */
    /* v23.163 ③ — 06a 펼침 배너 번호(1/2·2/2)와 카드 단계(1·2·3) 충돌 해소: 카드와 같은 정수 단계로 맞춘다. 첫 문장은 시트 요약과 글자 그대로 유지. */
    /* v23.166 ③ — 버튼 이름을 카드와 같은 '백업 파일 저장'으로, 로그인은 Google·카카오 셌을 밝혀 카카오 누락을 없앤다. */
    /* v23.169 ② — 06a 펼침 배너 절차 중복 압축(Gemini Pro): 본문은 경고 한 문장(게스트 저장 시트 요약과 같은 문장)만 남기고,
       1→2→3 순서는 배너 아래 카드로 이동하는 버튼 한 곳에만 적는다(카드 버튼 1·2·3 이 행동을 맡는다). */
    ko: "이 휴대폰의 임시 게스트 계정에만 저장돼요 — 기록을 지우거나 기기를 바꾸면 사라져요.",
    en: "Saved only in a temporary guest account on this phone — clearing history or switching devices erases it.",
  },
  'me.guestWarnCta': { ko: 'Google로 로그인', en: 'Sign in with Google' },
  'me.guestWarnLater': { ko: '나중에', en: 'Later' },
  'me.guestLinkDone': { ko: 'Google 계정에 연결했어요. 이제 다른 기기에서도 이어서 쓸 수 있어요.', en: 'Linked to Google. You can continue on other devices.' },
  'me.guestLinkFail': { ko: 'Google 연결을 시작하지 못했어요. 잠시 후 다시 시도해 주세요.', en: "Couldn't start Google linking. Please try again." },
  'me.proStatusTitle': { ko: '베타 팀 패스 체험 중', en: 'Team Pass beta trial active' },
  'me.proStatusNoCharge': { ko: '결제 없이 체험 중이에요', en: 'No payment is being taken' },
  'me.proTrialEnds': { ko: '체험 종료 예정', en: 'Trial ends' },
  'me.proTrialOff': { ko: '베타 체험 끄기', en: 'Turn off trial' },
  'me.proManage': { ko: 'Google Play 구독 관리', en: 'Manage on Google Play' },
  'me.sectionSubscribe': { ko: '구독', en: 'Subscription' },
  'me.sectionData': { ko: '내 데이터', en: 'My data' },
  'me.sectionHelp': { ko: '고객센터', en: 'Help' },
  'me.sectionLegal': { ko: '약관', en: 'Policies' },
  'me.sectionAccount': { ko: '계정', en: 'Account' },
  'me.sectionTheme': { ko: '화면', en: 'Display' },
  'me.themeLabel': { ko: '화면 테마', en: 'Appearance' },
  'me.themeNote': {
    ko: '밤에도 눈이 편한 어두운 화면을 쓸 수 있어요. 시스템을 고르면 기기 설정을 따라가요.',
    en: 'Use a dark screen for night. Choose System to follow this device.',
  },
  'me.themeLight': { ko: '라이트', en: 'Light' },
  'me.themeDark': { ko: '다크', en: 'Dark' },
  'me.themeSystem': { ko: '시스템', en: 'System' },
  'me.sectionLanguage': { ko: '언어 · Language', en: 'Language' },
  'me.languageLabel': { ko: '앱 표시 언어', en: 'App language' },
  'me.languageValueKo': { ko: '한국어', en: '한국어' },
  'me.languageValueEn': { ko: 'English', en: 'English' },
  'me.languageNote': {
    ko: '앱 화면은 한국어·English 두 가지를 지원해요. 해외에서 기사님께 보여줄 때는 장소 화면의 8개 언어 버튼을 쓰세요.',
    en: 'The app speaks Korean and English. For drivers abroad, use the 8-language button on a place screen.',
  },
  'me.languageSwitchedKo': { ko: '한국어로 표시합니다.', en: 'Switched to Korean.' },
  'me.languageSwitchedEn': { ko: 'Switched to English.', en: 'Switched to English.' },
  'me.currentPlan': { ko: '현재 이용권', en: 'Current plan' },
  'me.free': { ko: '무료', en: 'Free' },
  'me.proBeta': { ko: '팀 패스 (베타 체험)', en: 'Team Pass (beta trial)' },
  'me.restore': { ko: '패스 복원', en: 'Restore pass' },
  'me.backup': { ko: '일정 백업 파일 저장 (JSON)', en: 'Save a backup file (JSON)' },
  'me.restoreFile': { ko: '백업 파일에서 복원', en: 'Restore from a backup file' },
  'me.restored': { ko: '{n}개 항목을 복원했어요. 화면을 새로 고칩니다.', en: 'Restored {n} items. Reloading now.' },
  'me.restoreInvalid': {
    ko: '모아플랜 백업 파일이 아니거나 내용이 손상됐어요. 기존 데이터는 그대로 두었습니다.',
    en: 'This is not a valid MoaPlan backup. Your existing data was left untouched.',
  },
  'me.restoreFailed': {
    ko: '복원 중 저장 공간이 부족했어요. 원래 데이터로 되돌렸습니다. 사진을 몇 장 지운 뒤 다시 시도해 주세요.',
    en: 'Storage ran out while restoring, so we rolled back to your previous data. Free up some space and try again.',
  },
  'me.storage': { ko: '데이터 저장 방식', en: 'Where data is stored' },
  'me.appVersion': { ko: '앱 버전', en: 'App version' },
  'me.contact': { ko: '1:1 문의 (이메일)', en: 'Contact us by email' },
  'me.copyEmail': { ko: '고객센터 이메일 복사', en: 'Copy support email' },
  'me.emailCopied': { ko: '고객센터 이메일을 복사했어요. 메일 앱에서 붙여넣어 주세요.', en: 'Support email copied. Paste it into your mail app.' },
  'me.contactValue': { ko: '24시간 접수', en: 'Any time' },
  'me.faq': { ko: '자주 묻는 질문 (FAQ)', en: 'FAQ' },
  /* v23.163 ① — 팀 패스는 구독이 아니라 '일정 1건 · 30일' 단건 상품(자동 갱신 없음)이다. '환불·구독 정책'은
     구독제와 충돌해 읽히므로 실제 내용(결제·환불)에 맞는 이름으로 바꾼다(열리는 곳은 이용약관 모달 그대로). */
  'me.refund': { ko: '결제·환불 정책', en: 'Payment and refund policy' },
  'me.business': { ko: '사업자·운영자 정보', en: 'Operator information' },
  'me.terms': { ko: '이용약관', en: 'Terms of Service' },
  'me.privacy': { ko: '개인정보처리방침', en: 'Privacy Policy' },
  'me.logout': { ko: '로그아웃', en: 'Sign out' },
  'me.deleteAccount': { ko: '회원 탈퇴 (계정 영구 삭제)', en: 'Delete account (permanent)' },
  /* v23.163 ① — 게스트는 회원이 아니라 이 기기에서만 열리는 임시 계정이다. '회원 탈퇴'라고 적으면 위의 '이 기기에만 저장'과 충돌하므로 게스트용 문구를 따로 둔다. */
  'me.deleteGuestAccount': { ko: '게스트 데이터·임시 계정 삭제', en: 'Delete guest data & temp account' },
  'me.deleteGuestTitle': { ko: '게스트 데이터 삭제', en: 'Delete guest data' },
  'me.loggedOut': { ko: '로그아웃했어요.', en: 'Signed out.' },
  'me.planCount': { ko: '{n}개', en: '{n}' },
  'me.placeCount': { ko: '{n}곳', en: '{n}' },

  // 기사님께 보여주기 (현지어)
  'driver.entry': { ko: '기사님께 보여주기 (큰 글씨)', en: 'Show the driver (large text)' },
  'driver.hint': { ko: '기사님께 보여 주세요', en: 'Show this to the driver' },
  'driver.arrival': { ko: '{time} 도착 예정', en: 'Arrive by {time}' },
  'driver.placeFallback': { ko: '장소', en: 'Place' },
  'driver.addressEmpty': { ko: '주소를 함께 적어 두면 기사님이 바로 찾아요', en: 'Add an address and the driver can find it right away' },
  'driver.langNote': { ko: '안내 문구만 선택한 언어로 바뀌어요. 장소명·주소는 원래 표기 그대로 보여요.', en: 'Only the guide line changes language. Place names and addresses stay as written.' },
  'driver.openMaps': { ko: '구글맵으로 길 안내 열기', en: 'Open route in Google Maps' },
  'driver.addressLabel': { ko: '목적지 주소', en: 'Destination address' },
  'driver.localEmpty': {
    ko: '현지어 주소가 비어 있어 원래 주소를 그대로 보여 줘요. 장소 편집에서 「현지어 주소」를 채우면 기사님이 더 쉽게 찾아요.',
    en: 'No local-language address yet, so the original address is shown. Add one in the place editor so the driver finds it faster.',
  },
  'driver.copy': { ko: '문구 복사', en: 'Copy text' },
  'driver.copied': { ko: '복사했어요. 카톡으로 보내도 좋아요.', en: 'Copied. You can paste it into a chat.' },

  // 공통
  'common.close': { ko: '닫기', en: 'Close' },
  'common.cancel': { ko: '취소', en: 'Cancel' },
  'common.confirm': { ko: '확인', en: 'OK' },
  'common.save': { ko: '저장', en: 'Save' },
  'common.delete': { ko: '삭제', en: 'Delete' },
  'common.edit': { ko: '수정', en: 'Edit' },
};

/** 앱 UI 언어(ko/en) 감지·저장·전환 */
let currentLang: Lang | null = null;
const listeners = new Set<() => void>();

export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'ko' || saved === 'en') return saved;
  } catch {
    /* 저장소를 못 읽어도 동작 */
  }
  if (typeof navigator === 'undefined') return 'ko';
  const candidates = [navigator.language, ...(navigator.languages ?? [])].filter(Boolean) as string[];
  const first = candidates.find((v) => v) ?? 'ko';
  return first.toLowerCase().startsWith('ko') ? 'ko' : 'en';
}

export function getLang(): Lang {
  if (!currentLang) currentLang = detectLang();
  return currentLang;
}

export function setLang(lang: Lang) {
  currentLang = lang;
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    /* 저장 실패해도 이번 세션에는 적용 */
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
  listeners.forEach((fn) => fn());
}

/** 언어가 바뀌면 다시 렌더링되는 훅. 문구는 t()로 읽는다. */
export function useLang(): Lang {
  const [lang, set] = useState<Lang>(getLang);
  useEffect(() => {
    const sync = () => set(getLang());
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);
  return lang;
}

/**
 * 사전에 키를 만들 만큼 길지 않은 화면 문구는 한국어/English를 나란히 적어 바로 쓴다.
 * (예: tr('날씨 불러오는 중…', 'Loading weather…'))
 * 언어가 바뀌면 useTranslate()가 다시 그려 준다.
 */
export function tr(ko: string, en: string, vars?: Record<string, string | number>): string {
  let text = getLang() === 'ko' ? ko : en;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(String(v));
  }
  return text;
}

/** 언어가 바뀌면 자동으로 다시 그려지는 tr(). 화면 컴포넌트에서 const tr = useTranslate() 로 쓴다. */
export function useTranslate() {
  const lang = useLang();
  return (ko: string, en: string, vars?: Record<string, string | number>) => {
    let text = lang === 'ko' ? ko : en;
    if (vars) {
      for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(String(v));
    }
    return text;
  };
}

/** 사전에서 현재 언어 문구를 꺼낸다. 없으면 키를 그대로 보여 준다. */
export function t(key: string, vars?: Record<string, string | number>): string {
  const entry = MESSAGES[key];
  const lang = getLang();
  let text = entry ? entry[lang] : key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
  }
  return text;
}

if (typeof document !== 'undefined') {
  document.documentElement.lang = getLang();
}

/* ------------------------------------------------------------------ *
 * 저장된 데이터 안의 한국어 표기를 화면 언어에 맞춰 바꾼다
 * (항공사·공항·수하물·비행시간·날씨처럼 사전 데이터에 들어 있는 값)
 * ------------------------------------------------------------------ */
const EN_DATA_REPLACEMENTS: [RegExp, string][] = [
  [/대한항공/g, 'Korean Air'],
  [/아시아나항공/g, 'Asiana Airlines'],
  [/제주항공/g, 'Jeju Air'],
  [/진에어/g, 'Jin Air'],
  [/티웨이항공/g, 'Tway Air'],
  [/에어부산/g, 'Air Busan'],
  [/에어서울/g, 'Air Seoul'],
  // 공항 이름의 고유 부분 — 도시명보다 먼저 바꿔 '수완나품'이 'Suvarnabhumi'로 남게 한다(v23.12).
  [/수완나품/g, 'Suvarnabhumi'],
  [/돈므앙/g, 'Don Mueang'],
  [/창이/g, 'Changi'],
  [/타오위안/g, 'Taoyuan'],
  [/첵랍콕/g, 'Chek Lap Kok'],
  [/막탄/g, 'Mactan'],
  [/칼리보/g, 'Kalibo'],
  [/니노이아키노/g, 'Ninoy Aquino'],
  [/팡라오/g, 'Panglao'],
  [/응우라라이/g, 'Ngurah Rai'],
  [/떤선녓/g, 'Tan Son Nhat'],
  [/노이바이/g, 'Noi Bai'],
  [/깜라인/g, 'Cam Ranh'],
  [/신치토세/g, 'New Chitose'],
  [/이타미/g, 'Itami'],
  [/고마쓰/g, 'Komatsu'],
  [/센트레아/g, 'Centrair'],
  [/주부/g, 'Chubu'],
  [/나하/g, 'Naha'],
  [/샤를드골/g, 'Charles de Gaulle'],
  [/히스로/g, 'Heathrow'],
  [/피우미치노/g, 'Fiumicino'],
  [/존에프케네디/g, 'John F. Kennedy'],
  [/오헤어/g, "O'Hare"],
  [/인천/g, 'Incheon'],
  [/간사이/g, 'Kansai'],
  [/김포/g, 'Gimpo'],
  [/나리타/g, 'Narita'],
  [/하네다/g, 'Haneda'],
  [/오사카/g, 'Osaka'],
  [/도쿄/g, 'Tokyo'],
  [/후쿠오카/g, 'Fukuoka'],
  [/삿포로/g, 'Sapporo'],
  [/오키나와/g, 'Okinawa'],
  [/타이베이/g, 'Taipei'],
  [/방콕/g, 'Bangkok'],
  [/다낭/g, 'Da Nang'],
  [/호치민/g, 'Ho Chi Minh'],
  [/싱가포르/g, 'Singapore'],
  [/홍콩/g, 'Hong Kong'],
  [/제주/g, 'Jeju'],
  [/부산/g, 'Busan'],
  [/대구/g, 'Daegu'],
  [/청주/g, 'Cheongju'],
  // 그 밖의 주요 국제 도시 — 목적지 자유 입력·항공편 공항명·날씨 지역에 함께 쓴다(v23.12).
  [/프랑크푸르트/g, 'Frankfurt'],
  [/코타키나발루/g, 'Kota Kinabalu'],
  [/쿠알라룸푸르/g, 'Kuala Lumpur'],
  [/바르셀로나/g, 'Barcelona'],
  [/암스테르담/g, 'Amsterdam'],
  [/라스베이거스/g, 'Las Vegas'],
  [/산토리니/g, 'Santorini'],
  [/이스탄불/g, 'Istanbul'],
  [/부다페스트/g, 'Budapest'],
  [/브리즈번/g, 'Brisbane'],
  [/멜버른/g, 'Melbourne'],
  [/오클랜드/g, 'Auckland'],
  [/밴쿠버/g, 'Vancouver'],
  [/토론토/g, 'Toronto'],
  [/시애틀/g, 'Seattle'],
  [/보스턴/g, 'Boston'],
  [/워싱턴/g, 'Washington'],
  [/시카고/g, 'Chicago'],
  [/뉴욕/g, 'New York'],
  [/라스베가스/g, 'Las Vegas'],
  [/시드니/g, 'Sydney'],
  [/취리히/g, 'Zurich'],
  [/제네바/g, 'Geneva'],
  [/뮌헨/g, 'Munich'],
  [/베를린/g, 'Berlin'],
  [/브뤼셀/g, 'Brussels'],
  [/마드리드/g, 'Madrid'],
  [/피렌체/g, 'Florence'],
  [/베네치아/g, 'Venice'],
  [/밀라노/g, 'Milan'],
  [/리스본/g, 'Lisbon'],
  [/아테네/g, 'Athens'],
  [/프라하/g, 'Prague'],
  [/비엔나/g, 'Vienna'],
  [/로마/g, 'Rome'],
  [/두바이/g, 'Dubai'],
  [/아부다비/g, 'Abu Dhabi'],
  [/도하/g, 'Doha'],
  [/텔아비브/g, 'Tel Aviv'],
  [/카이로/g, 'Cairo'],
  [/케이프타운/g, 'Cape Town'],
  [/마카오/g, 'Macau'],
  [/칭다오/g, 'Qingdao'],
  [/상하이/g, 'Shanghai'],
  [/베이징/g, 'Beijing'],
  [/광저우/g, 'Guangzhou'],
  [/청두/g, 'Chengdu'],
  [/시안/g, "Xi'an"],
  [/마닐라/g, 'Manila'],
  [/세부/g, 'Cebu'],
  [/보라카이/g, 'Boracay'],
  [/보홀/g, 'Bohol'],
  [/나트랑/g, 'Nha Trang'],
  [/푸꾸옥/g, 'Phu Quoc'],
  [/호이안/g, 'Hoi An'],
  [/하노이/g, 'Hanoi'],
  [/치앙마이/g, 'Chiang Mai'],
  [/푸켓/g, 'Phuket'],
  [/자카르타/g, 'Jakarta'],
  [/발리/g, 'Bali'],
  [/가오슝/g, 'Kaohsiung'],
  [/나고야/g, 'Nagoya'],
  [/히로시마/g, 'Hiroshima'],
  [/가나자와/g, 'Kanazawa'],
  [/요코하마/g, 'Yokohama'],
  [/교토/g, 'Kyoto'],
  [/고베/g, 'Kobe'],
  [/하와이/g, 'Hawaii'],
  [/호놀룰루/g, 'Honolulu'],
  [/괌/g, 'Guam'],
  [/사이판/g, 'Saipan'],
  // 동네 이름 — 시작 일정·탐색 코스가 '성수동'·'연남동'을 목적지로 쓴다(v23.13).
  [/성수동/g, 'Seongsu'],
  [/연남동/g, 'Yeonnam-dong'],
  [/(\d+)시간\s*(\d+)분/g, '$1h $2m'],
  [/(\d+)시간/g, '$1h'],
  [/(\d+)분/g, '$1m'],
  [/위탁\s*(\d+)\s*kg/g, '$1kg checked'],
  [/기내\s*(\d+)\s*kg/g, '$1kg cabin'],
  [/출국편/g, 'Outbound'],
  [/귀국편/g, 'Return'],
  [/경유편/g, 'Connection'],
  // 긴 문구를 먼저 바꾼다 — '맑음'을 먼저 바꾸면 '대체로 맑음'이 '대체로 Clear'로 남는다(v23.11).
  [/대체로 맑음/g, 'Mostly clear'],
  [/맑음/g, 'Clear'],
  [/구름 조금/g, 'Partly cloudy'],
  [/흐림/g, 'Cloudy'],
  [/안개/g, 'Fog'],
  [/이슬비/g, 'Drizzle'],
  [/강한 비/g, 'Heavy rain'],
  [/비/g, 'Rain'],
  [/많은 눈/g, 'Heavy snow'],
  [/눈/g, 'Snow'],
  [/강한 소나기/g, 'Heavy showers'],
  [/소나기/g, 'Showers'],
  // 공항 접미어 — '인천국제공항' → 'Incheon International Airport'(v23.12).
  // 도시·고유 이름을 먼저 바꾼 뒤 붙여야 'Incheon국제공항' 같은 반쪽 표기가 남지 않는다.
  [/국제공항/g, ' International Airport'],
  [/공항/g, ' Airport'],
];

/** 저장된 값(항공사·공항·수하물·비행시간·날씨)을 English 모드에서만 영문 표기로 바꾼다. */
export function dataText(text: string): string {
  if (!text || getLang() !== 'en') return text;
  let out = text;
  for (const [pattern, replacement] of EN_DATA_REPLACEMENTS) out = out.replace(pattern, replacement);
  // 앞 글자와 붙어 생긴 겹공백·공백 앞 구두점을 정리한다('Incheon  International Airport').
  return out.replace(/\s{2,}/g, ' ').replace(/\s+([,.)])/g, '$1').trim();
}

/* ------------------------------------------------------------------ *
 * 카테고리·통화도 언어에 맞춰 보여 준다
 * ------------------------------------------------------------------ */
const CATEGORY_LABELS: Record<string, { ko: string; en: string }> = {
  food: { ko: '식당', en: 'Restaurant' },
  cafe: { ko: '카페', en: 'Café' },
  stay: { ko: '숙소', en: 'Stay' },
  move: { ko: '이동', en: 'Transport' },
  sight: { ko: '명소', en: 'Sight' },
  etc: { ko: '기타', en: 'Etc' },
};

export function categoryLabel(category: string): string {
  const meta = CATEGORY_LABELS[category];
  return meta ? meta[getLang()] : category;
}


/* 약속 라이브 상태(데이터는 한국어로 저장됨)를 화면 언어로 보여 준다. */
const LIVE_STATUS_LABELS: Record<string, { ko: string; en: string }> = {
  준비중: { ko: '준비중', en: 'Getting ready' },
  출발함: { ko: '출발함', en: 'On the way' },
  도착완료: { ko: '도착완료', en: 'Arrived' },
};

const GUEST_STATUS_LABELS: Record<string, { ko: string; en: string }> = {
  shared: { ko: '공유됨 · 확인 대기', en: 'Shared · awaiting' },
  confirmed: { ko: '확인함 · 참여 확정', en: 'Confirmed' },
  moving: { ko: '이동 중', en: 'On the way' },
  arrived: { ko: '도착', en: 'Arrived' },
};

export function liveStatusLabel(status: string): string {
  const meta = LIVE_STATUS_LABELS[status];
  return meta ? meta[getLang()] : status;
}

export function guestStatusLabel(status: string): string {
  const meta = GUEST_STATUS_LABELS[status];
  return meta ? meta[getLang()] : status;
}

/* ------------------------------------------------------------------ *
 * \'기사님께 보여주기\' 현지어 8종 (앱 UI 언어와 별개)
 * ------------------------------------------------------------------ */
export type DriverLang = 'ko' | 'en' | 'ja' | 'zh-TW' | 'zh-CN' | 'vi' | 'th' | 'id';

export interface DriverPhrase {
  /** "기사님, 이 주소로 가주세요" 같은 안내 문구 */
  please: string;
  /** 도착 예정 시간 앞에 붙는 말 */
  arrival: string;
  /** 주소가 비어 있을 때 안내 */
  addressHint: string;
  /** 장소명 라벨 */
  placeLabel: string;
  /** 현지어 주소 라벨 */
  addressLabel: string;
}

export const DRIVER_LANGS: { code: DriverLang; label: string; short: string }[] = [
  { code: 'ko', label: '한국어', short: '한' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'ja', label: '日本語', short: '日' },
  { code: 'zh-TW', label: '繁體中文', short: '繁' },
  { code: 'zh-CN', label: '简体中文', short: '简' },
  { code: 'vi', label: 'Tiếng Việt', short: 'VI' },
  { code: 'th', label: 'ไทย', short: 'TH' },
  { code: 'id', label: 'Bahasa Indonesia', short: 'ID' },
];

export const DRIVER_PHRASES: Record<DriverLang, DriverPhrase> = {
  ko: {
    please: '기사님, 이 주소로 가주세요.',
    arrival: '도착 예정',
    addressHint: '주소를 함께 적어 두면 기사님이 바로 찾아요',
    addressLabel: '목적지 주소',
    placeLabel: '장소',
  },
  en: {
    please: 'Driver, please take me to this address.',
    arrival: 'Arrive by',
    addressHint: 'Add an address and the driver can find it right away',
    addressLabel: 'Destination address',
    placeLabel: 'Place',
  },
  ja: {
    please: '運転手さん、この住所までお願いします。',
    arrival: '到着予定',
    addressHint: '住所も入力しておくと、運転手さんがすぐ見つけられます',
    addressLabel: '目的地の住所',
    placeLabel: '場所',
  },
  'zh-TW': {
    please: '司機先生，請載我到這個地址。',
    arrival: '預計抵達',
    addressHint: '一起填寫地址，司機先生就能馬上找到',
    addressLabel: '目的地地址',
    placeLabel: '地點',
  },
  'zh-CN': {
    please: '师傅，请带我到这个地址。',
    arrival: '预计到达',
    addressHint: '一并填写地址，师傅就能马上找到',
    addressLabel: '目的地地址',
    placeLabel: '地点',
  },
  vi: {
    please: 'Bác tài ơi, làm ơn đưa tôi đến địa chỉ này.',
    arrival: 'Dự kiến đến',
    addressHint: 'Điền thêm địa chỉ để tài xế tìm được ngay',
    addressLabel: 'Địa chỉ điểm đến',
    placeLabel: 'Địa điểm',
  },
  th: {
    please: 'คุณคนขับครับ/ค่ะ รบกวนพาไปที่อยู่นี้ด้วย',
    arrival: 'ถึงประมาณ',
    addressHint: 'ใส่ที่อยู่ด้วย คนขับจะหาได้ทันที',
    addressLabel: 'ที่อยู่ปลายทาง',
    placeLabel: 'สถานที่',
  },
  id: {
    please: 'Pak/Bu Sopir, tolong antar saya ke alamat ini.',
    arrival: 'Perkiraan tiba',
    addressHint: 'Isi alamatnya juga agar sopir langsung menemukannya',
    addressLabel: 'Alamat tujuan',
    placeLabel: 'Tempat',
  },
};

/** 기사님 화면의 현지어는 기기에 저장해 다음에 또 쓰게 한다. */
const DRIVER_LANG_KEY = 'moaplan.driverLang.v1';

export function getDriverLang(): DriverLang {
  try {
    const saved = localStorage.getItem(DRIVER_LANG_KEY) as DriverLang | null;
    if (saved && DRIVER_PHRASES[saved]) return saved;
  } catch {
    /* 저장소를 못 읽어도 동작 */
  }
  // 처음에는 앱 언어에 맞춰 시작한다(한국어면 ko, 그 외 en).
  return getLang() === 'ko' ? 'ko' : 'en';
}

export function setDriverLang(lang: DriverLang) {
  try {
    localStorage.setItem(DRIVER_LANG_KEY, lang);
  } catch {
    /* 저장 실패해도 이번 화면에는 적용 */
  }
}
