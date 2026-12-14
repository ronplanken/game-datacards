import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ListAdd } from "../ListAdd";

// Age of Sigmar factions group enhancements in an object of category-keyed
// arrays; 40K factions use a flat array. ListAdd stays mounted behind every
// mobile card, so an AoS warscroll used to take the whole page down with
// "enhancements.filter is not a function" before it could bail out.
const aosFaction = {
  id: "KRULEBOYZ",
  name: "Kruleboyz",
  enhancements: { artefacts: [], heroicTraits: [], other: [] },
};

const k40Faction = {
  id: "faction-1",
  name: "Space Marines",
  detachments: [{ name: "Gladius Task Force" }],
  enhancements: [{ name: "Artificer Armour", cost: 15, keywords: ["Adeptus Astartes"] }],
};

const twoDetachmentFaction = {
  id: "faction-3",
  name: "Necrons",
  detachments: [{ name: "Cryptek Conclave" }, { name: "Awakened Dynasty" }],
  enhancements: [
    { name: "Atomic Disintegrators", cost: 20, keywords: ["Cryptek"], detachment: "Cryptek Conclave" },
    { name: "Veil of Darkness", cost: 25, keywords: ["Necrons"], detachment: "Awakened Dynasty" },
  ],
};

let activeCard;

vi.mock("../../../../Hooks/useCardStorage", () => ({
  useCardStorage: () => ({ activeCard }),
}));

vi.mock("../../../../Hooks/useDataSourceStorage", () => ({
  useDataSourceStorage: () => ({ dataSource: { data: [aosFaction, k40Faction, twoDetachmentFaction] } }),
}));

vi.mock("../../../../Hooks/useSettingsStorage", () => ({
  useSettingsStorage: () => ({ settings: {}, updateSettings: vi.fn() }),
}));

vi.mock("../../../../Hooks/useUmami", () => ({
  useUmami: () => ({ trackEvent: vi.fn() }),
}));

let lists;
const addDatacard = vi.fn();

vi.mock("../../useMobileList", () => ({
  useMobileList: () => ({ lists, selectedList: 0, addDatacard }),
}));

describe("ListAdd", () => {
  let modalRoot;

  beforeEach(() => {
    lists = [{ cards: [] }];
    addDatacard.mockClear();
    modalRoot = document.createElement("div");
    modalRoot.setAttribute("id", "modal-root");
    document.body.appendChild(modalRoot);
  });

  afterEach(() => {
    document.body.removeChild(modalRoot);
    document.body.style.overflow = "";
  });

  it("renders nothing for an AoS warscroll instead of crashing on grouped enhancements", () => {
    activeCard = {
      name: "Killaboss on Great Gnashtoof",
      id: "warscroll-1",
      faction_id: "KRULEBOYZ",
      cardType: "warscroll",
      source: "aos",
      keywords: ["Hero", "Character"],
      points: 170,
    };

    const { container } = render(<ListAdd isVisible={false} setIsVisible={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("offers a 40K unit's eligible enhancements", () => {
    activeCard = {
      name: "Captain",
      id: "unit-1",
      faction_id: "faction-1",
      source: "40k-10e",
      keywords: ["Character"],
      factions: ["Adeptus Astartes"],
      points: [{ models: 1, cost: 80, active: true }],
    };

    render(<ListAdd isVisible={true} setIsVisible={vi.fn()} />);
    expect(screen.getByText("Add Captain")).toBeInTheDocument();
    expect(screen.getByText("Artificer Armour")).toBeInTheDocument();
    expect(screen.getByText("1 model")).toBeInTheDocument();
  });

  it("keeps the detachment picker when the current detachment has no enhancement for the unit", () => {
    activeCard = {
      name: "Overlord",
      id: "unit-4",
      faction_id: "faction-3",
      source: "40k-11e",
      keywords: ["Character"],
      factions: ["Necrons"],
      points: [{ models: 1, cost: 90 }],
    };

    render(<ListAdd isVisible={true} setIsVisible={vi.fn()} />);
    expect(screen.getByText("Cryptek Conclave")).toBeInTheDocument();
    expect(screen.queryByText("Veil of Darkness")).not.toBeInTheDocument();
  });

  it("keeps a chosen unit size selected on a list with no detachments", () => {
    activeCard = {
      name: "Intercessor Squad",
      id: "unit-2",
      faction_id: "faction-1",
      source: "40k-11e",
      keywords: [],
      points: [
        { models: 5, cost: 75 },
        { models: 10, cost: 150 },
      ],
    };

    render(<ListAdd isVisible={true} setIsVisible={vi.fn()} />);

    const addButton = screen.getByRole("button", { name: "Add to List" });
    expect(addButton).toBeDisabled();

    fireEvent.click(screen.getByText("5 models").closest("button"));

    expect(addButton).toBeEnabled();
  });

  it("clears the chosen unit size when the sheet stays open on a different card", () => {
    activeCard = {
      name: "Intercessor Squad",
      id: "unit-2",
      faction_id: "faction-1",
      source: "40k-11e",
      keywords: [],
      points: [
        { models: 5, cost: 75 },
        { models: 10, cost: 150 },
      ],
    };

    const { rerender } = render(<ListAdd isVisible={true} setIsVisible={vi.fn()} />);
    fireEvent.click(screen.getByText("10 models").closest("button"));
    expect(screen.getByRole("button", { name: "Add to List" })).toBeEnabled();

    activeCard = {
      name: "Hellblaster Squad",
      id: "unit-3",
      faction_id: "faction-1",
      source: "40k-11e",
      keywords: [],
      points: [
        { models: 5, cost: 110 },
        { models: 10, cost: 220 },
      ],
    };
    rerender(<ListAdd isVisible={true} setIsVisible={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Add to List" })).toBeDisabled();
  });

  it("moves the chosen unit size to the price that applies when the army changes", () => {
    activeCard = {
      name: "Intercessor Squad",
      id: "unit-2",
      faction_id: "faction-1",
      source: "40k-11e",
      keywords: [],
      points: [
        { models: 5, cost: 75 },
        { models: 5, cost: 80, detachment: "Gladius Task Force" },
        { models: 10, cost: 150 },
      ],
    };
    lists = [{ cards: [], detachments: [{ name: "Gladius Task Force" }] }];

    const { rerender } = render(<ListAdd isVisible={true} setIsVisible={vi.fn()} />);
    fireEvent.click(screen.getByText("5 models").closest("button"));
    expect(screen.getByText("80 pts")).toBeInTheDocument();

    lists = [{ cards: [] }];
    rerender(<ListAdd isVisible={true} setIsVisible={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Add to List" }));

    expect(addDatacard).toHaveBeenCalledWith(
      activeCard,
      expect.objectContaining({ models: 5, cost: 75 }),
      undefined,
      false,
    );
  });

  describe("attach to unit", () => {
    const squad = { uuid: "squad-1", name: "Intercessor Squad", source: "40k-11e", points: [{ models: 5, cost: 80 }] };
    const leader = {
      name: "Lieutenant",
      id: "unit-9",
      faction_id: "faction-1",
      source: "40k-11e",
      keywords: ["Character"],
      factions: ["Adeptus Astartes"],
      points: [{ models: 1, cost: 65 }],
      attachesTo: [{ type: "leader", target: "Intercessor Squad", targetType: "datasheet" }],
    };
    const support = {
      ...leader,
      name: "Apothecary",
      id: "unit-10",
      attachesTo: [{ ...leader.attachesTo[0], type: "support" }],
    };

    it("hides the section while the list has no unit to attach to", () => {
      activeCard = leader;
      render(<ListAdd isVisible={true} setIsVisible={vi.fn()} />);
      expect(screen.queryByText("Attach to unit")).not.toBeInTheDocument();
    });

    it("hides the section for a unit that cannot attach", () => {
      lists = [{ cards: [squad] }];
      activeCard = { ...leader, attachesTo: undefined };
      render(<ListAdd isVisible={true} setIsVisible={vi.fn()} />);
      expect(screen.queryByText("Attach to unit")).not.toBeInTheDocument();
    });

    it("adds a leader attached to the chosen unit", () => {
      lists = [{ cards: [squad] }];
      activeCard = leader;
      render(<ListAdd isVisible={true} setIsVisible={vi.fn()} />);
      expect(screen.getByText("Attach to unit")).toBeInTheDocument();
      expect(screen.getByText("Not attached")).toBeInTheDocument();
      fireEvent.click(screen.getByText("Intercessor Squad").closest("button"));
      fireEvent.click(screen.getByText("Add to List"));
      expect(addDatacard).toHaveBeenCalledWith(leader, leader.points[0], undefined, false, { attachedTo: "squad-1" });
    });

    it("adds a leader without an attachment when none is chosen", () => {
      lists = [{ cards: [squad] }];
      activeCard = leader;
      render(<ListAdd isVisible={true} setIsVisible={vi.fn()} />);
      fireEvent.click(screen.getByText("Add to List"));
      expect(addDatacard).toHaveBeenCalledWith(leader, leader.points[0], undefined, false);
    });

    it("marks the attachment as required for a support unit", () => {
      lists = [{ cards: [squad] }];
      activeCard = support;
      render(<ListAdd isVisible={true} setIsVisible={vi.fn()} />);
      expect(screen.getByText("Attach to unit (required)")).toBeInTheDocument();
      expect(screen.getByText("This Support unit must be attached to a unit.")).toBeInTheDocument();
      expect(screen.queryByText("Not attached")).not.toBeInTheDocument();
      fireEvent.click(screen.getByText("Intercessor Squad").closest("button"));
      expect(screen.queryByText("This Support unit must be attached to a unit.")).not.toBeInTheDocument();
    });
  });
});
