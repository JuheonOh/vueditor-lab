import { describe, expect, test } from "vitest";
import { mount } from "@vue/test-utils";
import AppInput from "@/components/ui/AppInput.vue";

describe("AppInput", () => {
  test("emits update on typing", async () => {
    const wrapper = mount(AppInput, {
      props: {
        modelValue: "",
      },
    });

    await wrapper.find("input").setValue("abc");
    expect(wrapper.emitted("update:modelValue")?.[0]).toEqual(["abc"]);
  });

  test("renders textarea mode", () => {
    const wrapper = mount(AppInput, {
      props: {
        modelValue: "hello",
        textarea: true,
      },
    });

    expect(wrapper.find("textarea").exists()).toBe(true);
  });
});
