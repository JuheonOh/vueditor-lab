import { describe, expect, test } from "vitest";
import { mount } from "@vue/test-utils";
import AppButton from "@/components/ui/AppButton.vue";

describe("AppButton", () => {
  test("renders slot text", () => {
    const wrapper = mount(AppButton, {
      slots: {
        default: "실행",
      },
    });
    expect(wrapper.text()).toContain("실행");
  });

  test("disables button when loading", () => {
    const wrapper = mount(AppButton, {
      props: {
        loading: true,
      },
      slots: {
        default: "실행",
      },
    });
    expect(wrapper.find("button").attributes("disabled")).toBeDefined();
  });
});
