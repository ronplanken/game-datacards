import { render, screen, fireEvent } from "@testing-library/react";
import { ListOverview } from "../ListOverview";

const mocks = vi.hoisted(() => ({
  editCard: vi.fn(),
  state: { mobileList: null, dataSourceId: "40k-11e" },
}));

vi.mock("../../useMobileList", () => ({
  useMobileList: () => mocks.state.mobileList,
}));
vi.mock("../../../DeleteConfirmModal", () => ({ deleteConfirmDialog: vi.fn() }));
vi.mock("../../Mobile/MobileModal", () => ({
  MobileModal: ({ isOpen, children, title }) =>
    isOpen ? (
      <div data-testid="mobile-modal">
        <span>{title}</span>
        {children}
      </div>
    ) : null,
}));
vi.mock("../ListSelector", () => ({ ListSelector: () => null }));
vi.mock("../ListEditCard", () => ({
  ListEditCard: ({ isVisible, card }) => {
    mocks.editCard(isVisible, card);
    return isVisible ? <div data-testid="edit-card">{card?.name}</div> : null;
  },
}));
vi.mock("../../MobileImporter", () => ({
  MobileGwImporter: () => null,
  MobileListForgeImporter: () => null,
}));
vi.mock("../../../../Hooks/useDataSourceStorage", () => ({
  useDataSourceStorage: () => ({ dataSource: { data: [] } }),
}));
vi.mock("../../../../Hooks/useFactionWithCustomContent", () => ({
  useFactionWithCustomContent: (faction) => faction,
}));

vi.mock("../../../../Hooks/useSettingsStorage", () => ({
  useCardLanguage: () => "en",
  useSettingsStorage: () => ({
    settings: { selectedDataSource: mocks.state.dataSourceId },
    updateSettings: vi.fn(),
  }),
}));
vi.mock("../../../../Premium", () => ({
  useCloudCategories: () => ({ categories: [] }),
  useAuth: () => ({ isAuthenticated: false }),
  ListSyncButton: () => null,
}));
vi.mock("../../../../Hooks/useCategorySharing", () => ({
  useCategorySharing: () => ({
    shareAnonymous: vi.fn(),
    shareOwned: vi.fn(),
    updateShare: vi.fn(),
    getExistingShare: vi.fn(() => Promise.resolve(null)),
    isSharing: false,
  }),
}));
vi.mock("../../../Toast/message", () => ({
  message: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("react-router-dom", () => ({
  useNavigate: () => vi.fn(),
  useLocation: () => ({ state: {}, pathname: "/mobile" }),
}));

const tier = { models: 5, cost: 80, active: true };

const captain = {
  uuid: "captain",
  name: "Captain",
  source: "40k-11e",
  keywords: ["Character"],
  points: [{ models: 1, cost: 90, active: true }],
  unitSize: { models: 1, cost: 90, active: true },
  attachesTo: [{ type: "leader", target: "Intercessor Squad", targetType: "datasheet" }],
};

const squad = {
  uuid: "squad",
  name: "Intercessor Squad",
  source: "40k-11e",
  keywords: ["Infantry"],
  points: [tier],
  unitSize: tier,
};

const setList = (cards, dataSource = "40k-11e") => {
  mocks.state.dataSourceId = dataSource;
  mocks.state.mobileList = {
    lists: [{ uuid: "a", name: "Default", type: "list", dataSource, cards }],
    selectedList: 0,
    removeDatacard: vi.fn(),
    deleteList: vi.fn(),
    selectedCloudCategoryId: null,
  };
};

const dialogus = {
  uuid: "dialogus",
  name: "Dialogus",
  source: "40k-11e",
  keywords: ["Character"],
  points: [{ models: 1, cost: 30, active: true }],
  unitSize: { models: 1, cost: 30, active: true },
  attachesTo: [{ type: "support", target: "Intercessor Squad", targetType: "datasheet" }],
};

describe("ListOverview - attached units on a squad", () => {
  it("names leaders and support units separately", () => {
    setList([{ ...captain, attachedTo: "squad" }, { ...dialogus, attachedTo: "squad" }, squad]);
    render(<ListOverview isVisible={true} setIsVisible={vi.fn()} />);
    expect(screen.getByText("Led by Captain")).toBeInTheDocument();
    expect(screen.getByText("Supported by Dialogus")).toBeInTheDocument();
  });

  it("does not call a support unit a leader", () => {
    setList([{ ...dialogus, attachedTo: "squad" }, squad]);
    render(<ListOverview isVisible={true} setIsVisible={vi.fn()} />);
    expect(screen.getByText("Supported by Dialogus")).toBeInTheDocument();
    expect(screen.queryByText(/Led by/)).not.toBeInTheDocument();
  });
});

describe("ListOverview - configure a unit already in the list", () => {
  beforeEach(() => {
    mocks.editCard.mockClear();
  });

  it("shows a configure button on every configured unit", () => {
    setList([captain, squad]);
    render(<ListOverview isVisible={true} setIsVisible={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Configure Captain" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Configure Intercessor Squad" })).toBeInTheDocument();
  });

  it("opens the configure screen for that unit", () => {
    setList([captain, squad]);
    render(<ListOverview isVisible={true} setIsVisible={vi.fn()} />);
    expect(screen.queryByTestId("edit-card")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Configure Captain" }));
    expect(screen.getByTestId("edit-card")).toHaveTextContent("Captain");
    expect(mocks.editCard).toHaveBeenLastCalledWith(true, expect.objectContaining({ uuid: "captain" }));
  });

  it("keeps the Set button, without a second configure button, on an unconfigured unit", () => {
    setList([{ ...squad, unitSize: undefined }]);
    render(<ListOverview isVisible={true} setIsVisible={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Set" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Configure Intercessor Squad" })).not.toBeInTheDocument();
  });

  it("hides the configure button on a unit without points tiers", () => {
    setList([{ ...squad, points: undefined }]);
    render(<ListOverview isVisible={true} setIsVisible={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Configure Intercessor Squad" })).not.toBeInTheDocument();
  });
});
