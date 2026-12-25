import { CalendarDays } from "lucide-react";
import { ListRow } from "@/components/duleko/SettingsList";
import { Segmented } from "@/components/ui/segmented";
import { useI18n } from "@/lib/i18n";
import { formatDate, todayKey } from "@/lib/utils";

/**
 * Settings > Dates: one row, Nepali (BS) - the default - or English (AD).
 * Today's date under it, in the calendar picked, shows what the choice does.
 */
export function CalendarPicker() {
  const { t, lang, calendar, setCalendar } = useI18n();
  return (
    <ListRow
      icon={CalendarDays}
      boxed
      title={t("dateCalendarTitle")}
      hint={t("settingsToday", { date: formatDate(todayKey(), lang) })}
      trailing={
        <Segmented
          label={t("dateCalendarTitle")}
          value={calendar}
          onChange={(next) => setCalendar(next)}
          options={[
            { value: "bs", label: t("dateCalendarBs") },
            { value: "ad", label: t("dateCalendarAd") },
          ]}
        />
      }
    />
  );
}
