import { destinationOverseas } from '../../lib/mapScope';

// PlanScreen 컴포넌트 내부:
const isOverseasPlan = useMemo(
  () => destinationOverseas(plan.destination) || (plan.travel_mode && plan.currency !== 'KRW'),
  [plan.destination, plan.travel_mode, plan.currency]
);

// ... JSX 내 PlaceSheet 렌더링 부분 ...
<PlaceSheet
  open={placeSheetOpen}
  onClose={() => setPlaceSheetOpen(false)}
  onSubmit={handleSavePlace}
  initialPlace={editingPlace}
  dayIndex={selectedDayIndex}
  overseas={isOverseasPlan}
/>