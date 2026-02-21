import { describe, expect, test } from "vitest";
import { mount } from "@vue/test-utils";
import AppCard from "@/components/ui/AppCard.vue";

describe("AppCard", () => {
  test("renders title and content", () => {
    const wrapper = mount(AppCard, {
      props: {
        title: "테스트 카드",
      },
      slots: {
        default: "<p>content</p>",
      },
    });

    expect(wrapper.text()).toContain("테스트 카드");
    expect(wrapper.text()).toContain("content");
  });
});
