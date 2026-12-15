/**
 * Tabs — one panel visible at a time.
 *
 * RAC's `Tabs`: arrow keys move between tabs, the selected panel is the only
 * one in the tab order. Keys are strings; `content` is any node.
 */
import { type ReactNode } from "react";
import {
  Tab,
  TabList,
  TabPanel,
  Tabs as AriaTabs,
} from "react-aria-components";
import "./Tabs.css";

export type TabItem = {
  readonly id: string;
  readonly label: string;
  readonly content: ReactNode;
};

export type TabsProps = {
  /** The accessible name of the tab list, e.g. "Sezioni della scheda". */
  readonly label: string;
  readonly items: readonly TabItem[];
  readonly selectedKey?: string;
  readonly onSelectionChange?: (key: string) => void;
};

export function Tabs({
  label,
  items,
  selectedKey,
  onSelectionChange,
}: TabsProps) {
  return (
    <AriaTabs
      className="nv-Tabs"
      {...(selectedKey === undefined ? {} : { selectedKey })}
      {...(onSelectionChange === undefined
        ? {}
        : { onSelectionChange: (key) => onSelectionChange(String(key)) })}
    >
      <TabList className="nv-Tabs-list" aria-label={label}>
        {items.map((item) => (
          <Tab key={item.id} id={item.id} className="nv-Tabs-tab">
            {item.label}
          </Tab>
        ))}
      </TabList>
      {items.map((item) => (
        <TabPanel key={item.id} id={item.id} className="nv-Tabs-panel">
          {item.content}
        </TabPanel>
      ))}
    </AriaTabs>
  );
}
