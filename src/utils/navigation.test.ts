import { router } from "expo-router";
import { goBackOrReplace } from "./navigation";

jest.mock("expo-router", () => ({
  router: {
    canGoBack: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
  },
}));

const mockedRouter = jest.mocked(router);

describe("goBackOrReplace", () => {
  beforeEach(() => jest.clearAllMocks());

  it("goes back when navigation history exists", () => {
    mockedRouter.canGoBack.mockReturnValue(true);

    goBackOrReplace("/(tabs)/products");

    expect(mockedRouter.back).toHaveBeenCalledTimes(1);
    expect(mockedRouter.replace).not.toHaveBeenCalled();
  });

  it("replaces with a safe destination when there is no history", () => {
    mockedRouter.canGoBack.mockReturnValue(false);

    goBackOrReplace("/(tabs)/products");

    expect(mockedRouter.back).not.toHaveBeenCalled();
    expect(mockedRouter.replace).toHaveBeenCalledWith("/(tabs)/products");
  });
});
